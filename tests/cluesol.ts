/**
 * Cluesol integration tests — run with `anchor test` (spins up solana-test-validator,
 * deploys the program, then runs this file with `tsx --test`).
 *
 * Covers every rule at the program boundary, malicious/invalid transactions,
 * the full hackathon demo scenario, and vault accounting invariants.
 */
import * as anchor from "@coral-xyz/anchor";
import { AnchorProvider, BN, Program, Wallet } from "@coral-xyz/anchor";
import { Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram } from "@solana/web3.js";
import { createMint, getAccount, getOrCreateAssociatedTokenAccount, mintTo, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { expect } from "chai";
import { before, describe, it } from "node:test";
import {
  DEMO_POLICY,
  Side,
  sizeForRisk,
  usd,
  validateOrder,
  notional,
  type Policy,
} from "@cluesol/risk";
import { CluesolClient, CluesolTxError, configPda, encodeSymbol, marketPda, vaultPda } from "@cluesol/sdk";
import type { Cluesol } from "../target/types/cluesol";

const provider = AnchorProvider.env();
anchor.setProvider(provider);
const program = anchor.workspace.Cluesol as Program<Cluesol>;
const conn = provider.connection;
const admin = (provider.wallet as Wallet).payer;

const DEMO_MARKET = 1;
const STALE_MARKET = 2;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let mint: PublicKey;

function clientFor(kp: Keypair) {
  const p = new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" });
  return CluesolClient.fromProgram(new Program<Cluesol>(program.idl as any, p));
}
const adminClient = clientFor(admin);

async function newTrader(usdc = 1_000): Promise<{ kp: Keypair; c: CluesolClient }> {
  const kp = Keypair.generate();
  const sig = await conn.requestAirdrop(kp.publicKey, 5 * LAMPORTS_PER_SOL);
  await conn.confirmTransaction(sig, "confirmed");
  const ata = await getOrCreateAssociatedTokenAccount(conn, admin, mint, kp.publicKey);
  await mintTo(conn, admin, mint, ata.address, admin, usdc * 1_000_000);
  return { kp, c: clientFor(kp) };
}

async function expectRejected(p: Promise<unknown>, name: string): Promise<CluesolTxError> {
  try {
    await p;
  } catch (e) {
    expect(e, String(e)).to.be.instanceOf(CluesolTxError);
    const err = e as CluesolTxError;
    expect(err.parsed.name, err.parsed.logs.join("\n")).to.equal(name);
    return err;
  }
  throw new Error(`expected ${name}, but the transaction succeeded`);
}

async function expectAnchorConstraint(p: Promise<unknown>, needle: RegExp) {
  try {
    await p;
  } catch (e: any) {
    const text = [String(e?.message), ...(e?.parsed?.logs ?? e?.logs ?? [])].join("\n");
    expect(text).to.match(needle);
    return;
  }
  throw new Error("expected a constraint violation");
}

async function setPrice(index: number, price: bigint) {
  await adminClient.updatePrice(index, price);
}

/** Opens a $budget-risk position sized by the shared risk engine. */
async function openSized(c: CluesolClient, side: Side, entry: bigint, stop: bigint, budget = usd(10), tp = 0n, policy: Policy = DEMO_POLICY) {
  const m = (await c.fetchMarket(DEMO_MARKET))!;
  const s = sizeForRisk(m.params, policy, side, entry, stop, budget);
  return c.openPosition({ marketIndex: DEMO_MARKET, side, size: s.size, margin: s.margin, stopPrice: stop, takeProfitPrice: tp, acceptablePrice: 0n });
}

async function stopOut(c: CluesolClient, owner: PublicKey, exitPrice: bigint) {
  await setPrice(DEMO_MARKET, exitPrice);
  const [pos] = await c.fetchPositions(owner);
  await adminClient.executeTrigger(pos); // admin acts as keeper
}

async function assertVaultInvariant() {
  const cfg = (await adminClient.fetchConfig())!;
  const vault = await getAccount(conn, cfg.vault);
  expect(vault.amount >= cfg.houseBalance + cfg.totalUserCollateral, "vault must cover house + users").to.equal(true);
  expect(vault.amount).to.equal(cfg.houseBalance + cfg.totalUserCollateral);
}

const marketArgs = (index: number, symbol: string, maxAge: number, isDemo: boolean) => ({
  index,
  symbol: encodeSymbol(symbol),
  oracleAuthority: admin.publicKey,
  isDemoOracle: isDemo,
  initialPrice: new BN(usd(150).toString()),
  maxPriceAgeSecs: maxAge,
  takerFeeBps: 5,
  maintMarginBps: 500,
  slippageBufferBps: 10,
  maxLeverageBps: 200_000,
  lotSize: new BN(1_000_000),
  minNotional: new BN(1_000_000),
});

describe("cluesol", () => {
  before(async () => {
    mint = await createMint(conn, admin, admin.publicKey, null, 6);
    await program.methods
      .initialize(new BN(2)) // 2-second policy timelock for tests
      .accountsPartial({
        admin: admin.publicKey,
        config: configPda(program.programId),
        collateralMint: mint,
        vault: vaultPda(program.programId),
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    for (const [i, sym, age] of [
      [DEMO_MARKET, "SOL-DEMO", 3600],
      [STALE_MARKET, "SOL-STALE", 1],
    ] as const) {
      await program.methods
        .createMarket(marketArgs(i, sym, age, true))
        .accountsPartial({ admin: admin.publicKey, config: configPda(program.programId), market: marketPda(program.programId, i) })
        .rpc();
    }
    const adminAta = await getOrCreateAssociatedTokenAccount(conn, admin, mint, admin.publicKey);
    await mintTo(conn, admin, mint, adminAta.address, admin, 100_000 * 1_000_000);
    await program.methods
      .fundHouse(new BN(50_000 * 1_000_000))
      .accountsPartial({
        signer: admin.publicKey,
        config: configPda(program.programId),
        vault: vaultPda(program.programId),
        collateralMint: mint,
        signerTokenAccount: adminAta.address,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
  });

  // ------------------------------------------------------------ policy

  describe("risk profile", () => {
    it("rejects an invalid policy (daily limit below per-trade limit)", async () => {
      const { c } = await newTrader();
      await expectRejected(c.initializeProfile({ ...DEMO_POLICY, dailyLossLimit: usd(5) }), "InvalidPolicy");
    });

    it("rejects zero max-consecutive-losses and absurd leverage", async () => {
      const { c } = await newTrader();
      await expectRejected(c.initializeProfile({ ...DEMO_POLICY, maxConsecutiveLosses: 0 }), "InvalidPolicy");
      await expectRejected(c.initializeProfile({ ...DEMO_POLICY, maxLeverageBps: 1_000_000 }), "InvalidPolicy");
    });

    it("creates a profile exactly once (streaks cannot be reset by re-initializing)", async () => {
      const { c } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      const p = (await c.fetchProfile())!;
      expect(p.policy).to.deep.equal(DEMO_POLICY);
      await expectAnchorConstraint(c.initializeProfile(DEMO_POLICY), /already in use|custom program error: 0x0/);
    });

    it("applies tightening immediately and time-locks loosening", async () => {
      const { c } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.updatePolicy({ ...DEMO_POLICY, maxLeverageBps: 30_000 });
      expect((await c.fetchProfile())!.policy.maxLeverageBps).to.equal(30_000);

      await c.updatePolicy({ ...DEMO_POLICY, maxLeverageBps: 100_000 });
      let p = (await c.fetchProfile())!;
      expect(p.policy.maxLeverageBps).to.equal(30_000);
      expect(p.pendingPolicy?.maxLeverageBps).to.equal(100_000);
      await expectRejected(c.applyPendingPolicy(), "PolicyTimelocked");
      await sleep(3_000);
      await c.applyPendingPolicy();
      p = (await c.fetchProfile())!;
      expect(p.policy.maxLeverageBps).to.equal(100_000);
      expect(p.pendingPolicy).to.equal(null);
    });

    it("cannot disable the mandatory stop-loss instantly", async () => {
      const { c } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.updatePolicy({ ...DEMO_POLICY, requireStopLoss: false });
      expect((await c.fetchProfile())!.policy.requireStopLoss).to.equal(true);
    });
  });

  // ----------------------------------------------------------- collateral

  describe("collateral", () => {
    it("deposits and withdraws; cannot withdraw more than free collateral", async () => {
      const { c } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(200));
      expect((await c.fetchProfile())!.freeCollateral).to.equal(usd(200));
      await expectRejected(c.withdraw(usd(201)), "InsufficientCollateral");
      await c.withdraw(usd(50));
      expect((await c.fetchProfile())!.freeCollateral).to.equal(usd(150));
      await assertVaultInvariant();
    });
  });

  // ------------------------------------------------------------- trading

  describe("order validation at the program boundary", () => {
    let c: CluesolClient;
    let kp: Keypair;
    before(async () => {
      ({ c, kp } = await newTrader());
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(500));
      await setPrice(DEMO_MARKET, usd(150));
    });

    it("opens a valid risk-sized long and stores the same numbers the frontend computes", async () => {
      const m = (await c.fetchMarket(DEMO_MARKET))!;
      const before = (await c.fetchProfile())!;
      const s = sizeForRisk(m.params, DEMO_POLICY, Side.Long, usd(150), usd(147), usd(10));
      const quote = validateOrder(
        m.params,
        DEMO_POLICY,
        before.state,
        { side: Side.Long, size: s.size, margin: s.margin, stopPrice: usd(147), takeProfitPrice: usd(156) },
        usd(150),
        BigInt(Math.floor(Date.now() / 1000)),
      );
      await c.openPosition({ marketIndex: DEMO_MARKET, side: Side.Long, size: s.size, margin: s.margin, stopPrice: usd(147), takeProfitPrice: usd(156), acceptablePrice: usd(151) });
      const [pos] = await c.fetchPositions(kp.publicKey);
      expect(pos.liqPrice).to.equal(quote.liqPrice);
      expect(pos.riskAmount).to.equal(quote.riskAmount);
      expect(pos.leverageBps).to.equal(quote.leverageBps);
      expect(Number(pos.leverageBps)).to.be.at.most(50_000);
      const after = (await c.fetchProfile())!;
      expect(after.freeCollateral).to.equal(before.freeCollateral - s.margin - quote.openFee);
      expect(after.state.openRisk).to.equal(quote.riskAmount);
      await c.closePosition(pos);
      await assertVaultInvariant();
    });

    const base = async () => {
      const m = (await c.fetchMarket(DEMO_MARKET))!;
      const s = sizeForRisk(m.params, DEMO_POLICY, Side.Long, usd(150), usd(147), usd(10));
      return { marketIndex: DEMO_MARKET, side: Side.Long, size: s.size, margin: s.margin, stopPrice: usd(147), takeProfitPrice: 0n, acceptablePrice: 0n };
    };

    it("rejects a trade without stop-loss", async () => {
      await expectRejected(c.openPosition({ ...(await base()), stopPrice: 0n }), "StopLossRequired");
    });

    it("rejects a long with its stop above entry", async () => {
      await expectRejected(c.openPosition({ ...(await base()), stopPrice: usd(151) }), "InvalidStopLoss");
    });

    it("rejects leverage above policy (10x) even when risk is within limits", async () => {
      const o = await base();
      await expectRejected(c.openPosition({ ...o, margin: notional(o.size, usd(150)) / 10n }), "MaxLeverageExceeded");
    });

    it("rejects risk above the per-trade limit", async () => {
      const o = await base();
      await expectRejected(c.openPosition({ ...o, size: o.size * 2n, margin: o.margin * 2n }), "TradeRiskExceeded");
    });

    it("rejects a stop that sits too close to liquidation", async () => {
      // Wide stop (18%) at exactly 5x: liquidation (~16% away) is above the stop.
      await c.updatePolicy({ ...DEMO_POLICY }); // no-op tighten to prove updates don't bypass
      const size = 100_000_000n; // 0.1 SOL so risk stays under $10
      await expectRejected(
        c.openPosition({ marketIndex: DEMO_MARKET, side: Side.Long, size, margin: notional(size, usd(150)) / 5n, stopPrice: usd(123), takeProfitPrice: 0n, acceptablePrice: 0n }),
        "LiquidationSafety",
      );
    });

    it("rejects when price moved past the acceptable price", async () => {
      await expectRejected(c.openPosition({ ...(await base()), acceptablePrice: usd(149) }), "SlippageExceeded");
    });

    it("rejects size not aligned to the market lot", async () => {
      const o = await base();
      await expectRejected(c.openPosition({ ...o, size: o.size + 1n }), "InvalidSize");
    });

    it("rejects when free collateral is insufficient", async () => {
      const { c: poor } = await newTrader(5);
      await poor.initializeProfile(DEMO_POLICY);
      await poor.deposit(usd(5));
      await expectRejected(poor.openPosition(await base()), "InsufficientCollateral");
    });

    it("rejects trading on a stale oracle price", async () => {
      await sleep(2_500);
      const o = await base();
      await expectRejected(c.openPosition({ ...o, marketIndex: STALE_MARKET }), "StalePrice");
    });

    it("validate_trade dry-run reports the same rejection without sending", async () => {
      const o = await base();
      const r = await c.simulateValidateTrade({ ...o, stopPrice: 0n });
      expect(r.ok).to.equal(false);
      if (!r.ok) expect(r.error.name).to.equal("StopLossRequired");
      const ok = await c.simulateValidateTrade(o);
      expect(ok.ok).to.equal(true);
    });
  });

  // ----------------------------------------------------- malicious callers

  describe("access control", () => {
    it("a wallet cannot open a position against someone else's profile", async () => {
      const a = await newTrader();
      const b = await newTrader();
      await a.c.initializeProfile(DEMO_POLICY);
      await a.c.deposit(usd(200));
      const m = (await a.c.fetchMarket(DEMO_MARKET))!;
      const s = sizeForRisk(m.params, DEMO_POLICY, Side.Long, m.price, (m.price * 98n) / 100n, usd(10));
      const victim = a.c.profileAddress();
      await expectAnchorConstraint(
        b.c.program.methods
          .openPosition({ side: 0, size: new BN(s.size.toString()), margin: new BN(s.margin.toString()), stopPrice: new BN(((m.price * 98n) / 100n).toString()), takeProfitPrice: new BN(0), acceptablePrice: new BN(0) })
          .accountsPartial({
            owner: b.kp.publicKey,
            config: configPda(program.programId),
            market: marketPda(program.programId, DEMO_MARKET),
            profile: victim,
            position: a.c.positionAddress(b.kp.publicKey, 0),
          })
          .rpc(),
        /ConstraintSeeds|AccountNotInitialized|ConstraintHasOne|seeds constraint/i,
      );
    });

    it("only the oracle authority can move the price", async () => {
      const { c } = await newTrader();
      await expectAnchorConstraint(c.updatePrice(DEMO_MARKET, usd(1)), /ConstraintHasOne|has one|2001/i);
    });

    it("a keeper cannot close a position whose trigger is not met", async () => {
      await setPrice(DEMO_MARKET, usd(150));
      const { c, kp } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(200));
      await openSized(c, Side.Long, usd(150), usd(147));
      const [pos] = await c.fetchPositions(kp.publicKey);
      await expectRejected(adminClient.executeTrigger(pos), "TriggerNotMet");
    });

    it("a stop-loss can be tightened but never widened", async () => {
      const { c, kp } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(200));
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Long, usd(150), usd(147));
      const [pos] = await c.fetchPositions(kp.publicKey);
      await expectRejected(c.updateStopLoss(pos, usd(146)), "StopLossCanOnlyTighten");
      await c.updateStopLoss(pos, usd(148));
      const [after] = await c.fetchPositions(kp.publicKey);
      expect(after.stopPrice).to.equal(usd(148));
      expect(after.riskAmount < pos.riskAmount).to.equal(true);
      expect((await c.fetchProfile())!.state.openRisk).to.equal(after.riskAmount);
    });

    it("only the admin can withdraw house liquidity", async () => {
      const { kp } = await newTrader();
      const ata = await getOrCreateAssociatedTokenAccount(conn, admin, mint, kp.publicKey);
      const p = new AnchorProvider(conn, new Wallet(kp), {});
      const prog = new Program<Cluesol>(program.idl as any, p);
      await expectAnchorConstraint(
        prog.methods
          .withdrawHouse(new BN(1))
          .accountsPartial({ signer: kp.publicKey, config: configPda(program.programId), vault: vaultPda(program.programId), collateralMint: mint, signerTokenAccount: ata.address, tokenProgram: TOKEN_PROGRAM_ID })
          .rpc(),
        /Unauthorized/,
      );
    });
  });

  // -------------------------------------------------------- the demo story

  describe("hackathon demo: two losses → cooldown → 10x revenge trade rejected on-chain", () => {
    it("runs the full scenario", async () => {
      const { c, kp } = await newTrader();
      // 1-2. connect + configure: $10/trade, 5x, $30/day, 2 losses, 30 min cooldown, stop required
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(300));

      // 3-4. valid SOL long, closes at a loss via keeper stop-loss
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Long, usd(150), usd(147));
      await stopOut(c, kp.publicKey, usd(146.9));
      let p = (await c.fetchProfile())!;
      expect(p.state.consecutiveLosses).to.equal(1);
      expect(p.totalLosses).to.equal(1);
      expect(p.state.dailyRealizedPnl < 0n).to.equal(true);
      expect(-p.state.dailyRealizedPnl <= usd(10)).to.equal(true);

      // 5-6. second valid position, second loss
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Long, usd(150), usd(147));
      await stopOut(c, kp.publicKey, usd(146.9));

      // 7. cooldown active, measured on-chain
      p = (await c.fetchProfile())!;
      const now = BigInt(Math.floor(Date.now() / 1000));
      expect(p.state.consecutiveLosses).to.equal(0);
      expect(p.cooldownsTriggered).to.equal(1);
      expect(Number(p.state.cooldownUntil - now)).to.be.within(1_700, 1_801);

      // 8-9. 10x revenge trade → rejected by the program
      await setPrice(DEMO_MARKET, usd(150));
      const m = (await c.fetchMarket(DEMO_MARKET))!;
      const s = sizeForRisk(m.params, DEMO_POLICY, Side.Long, usd(150), usd(147), usd(10));
      const err = await expectRejected(
        c.openPosition({ marketIndex: DEMO_MARKET, side: Side.Long, size: s.size, margin: notional(s.size, usd(150)) / 10n, stopPrice: usd(147), takeProfitPrice: 0n, acceptablePrice: 0n }),
        "CooldownActive",
      );
      expect(err.parsed.message).to.equal("Cooldown active. Try again in 30 minutes.");
      expect(err.parsed.logs.join("\n")).to.contain("CLUESOL TRADE REJECTED");

      // Same rejection landed on-chain as a failed transaction (judges can open it in an explorer).
      const landed = await expectRejected(
        c.openPosition({ marketIndex: DEMO_MARKET, side: Side.Long, size: s.size, margin: notional(s.size, usd(150)) / 10n, stopPrice: usd(147), takeProfitPrice: 0n, acceptablePrice: 0n }, { recordOnchain: true }),
        "CooldownActive",
      );
      expect(landed.parsed.signature).to.be.a("string");

      // Even a perfectly valid 5x trade is blocked during cooldown, but closing/withdrawing is not.
      await expectRejected(openSized(c, Side.Long, usd(150), usd(147)), "CooldownActive");
      await c.withdraw(usd(10));
      await assertVaultInvariant();
    });
  });

  describe("cooldown expiry, daily limit, take-profit, liquidation", () => {
    it("allows trading again after cooldown — but still enforces leverage", async () => {
      const policy = { ...DEMO_POLICY, cooldownSecs: 2 };
      const { c, kp } = await newTrader();
      await c.initializeProfile(policy);
      await c.deposit(usd(300));
      for (let i = 0; i < 2; i++) {
        await setPrice(DEMO_MARKET, usd(150));
        await openSized(c, Side.Long, usd(150), usd(147), usd(10), 0n, policy);
        await stopOut(c, kp.publicKey, usd(146.9));
      }
      await setPrice(DEMO_MARKET, usd(150));
      await expectRejected(openSized(c, Side.Long, usd(150), usd(147), usd(9), 0n, policy), "CooldownActive");
      await sleep(3_000);
      await setPrice(DEMO_MARKET, usd(150));
      const m = (await c.fetchMarket(DEMO_MARKET))!;
      const s = sizeForRisk(m.params, policy, Side.Long, usd(150), usd(147), usd(5));
      await expectRejected(
        c.openPosition({ marketIndex: DEMO_MARKET, side: Side.Long, size: s.size, margin: notional(s.size, usd(150)) / 10n, stopPrice: usd(147), takeProfitPrice: 0n, acceptablePrice: 0n }),
        "MaxLeverageExceeded",
      );
      await c.openPosition({ marketIndex: DEMO_MARKET, side: Side.Long, size: s.size, margin: s.margin, stopPrice: usd(147), takeProfitPrice: 0n, acceptablePrice: 0n });
    });

    it("counts realized losses and open risk against the daily limit", async () => {
      const policy = { ...DEMO_POLICY, dailyLossLimit: usd(15), maxConsecutiveLosses: 5 };
      const { c, kp } = await newTrader();
      await c.initializeProfile(policy);
      await c.deposit(usd(300));
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Long, usd(150), usd(147), usd(10), 0n, policy);
      await stopOut(c, kp.publicKey, usd(146.9));
      await setPrice(DEMO_MARKET, usd(150));
      await expectRejected(openSized(c, Side.Long, usd(150), usd(147), usd(10), 0n, policy), "DailyRiskExceeded");
      // A smaller trade that fits the remaining allowance is fine.
      await openSized(c, Side.Long, usd(150), usd(147), usd(4), 0n, policy);
    });

    it("keeper take-profit records a win and resets the loss streak", async () => {
      const { c, kp } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(300));
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Long, usd(150), usd(147));
      await stopOut(c, kp.publicKey, usd(146.9));
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Short, usd(150), usd(153), usd(10), usd(144));
      await stopOut(c, kp.publicKey, usd(143.5));
      const p = (await c.fetchProfile())!;
      expect(p.state.consecutiveLosses).to.equal(0);
      expect(p.totalWins).to.equal(1);
      expect(p.state.cooldownUntil).to.equal(0n);
      await assertVaultInvariant();
    });

    it("a price gap through the stop triggers liquidation; payout floors at zero (stops are not guaranteed fills)", async () => {
      const { c, kp } = await newTrader();
      await c.initializeProfile(DEMO_POLICY);
      await c.deposit(usd(300));
      await setPrice(DEMO_MARKET, usd(150));
      await openSized(c, Side.Long, usd(150), usd(147));
      const [pos] = await c.fetchPositions(kp.publicKey);
      await setPrice(DEMO_MARKET, pos.liqPrice - usd(20));
      await adminClient.executeTrigger(pos);
      const p = (await c.fetchProfile())!;
      expect(p.lockedCollateral).to.equal(0n);
      expect(-p.state.dailyRealizedPnl > usd(10)).to.equal(true); // loss exceeded the estimate
      await assertVaultInvariant();
    });
  });
});
