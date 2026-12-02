/**
 * One-time protocol setup on devnet (or localnet).
 *
 *   ANCHOR_WALLET=~/.config/solana/id.json KEEPER_PUBKEY=<keeper pubkey> pnpm init:devnet
 *
 * Creates: config + vault, market 0 SOL-PERP (price relayed from Pyth Hermes by the keeper),
 * market 1 SOL-DEMO (operator-controlled price, for the scripted demo), and optionally
 * seeds the house pool with HOUSE_FUND_USDC from the admin's USDC account.
 */
import { BN } from "@cluesol/sdk";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { DEVNET_USDC_MINT, encodeSymbol, fetchHermesPrice, MARKET_INDEX } from "@cluesol/sdk";
import { clientFor, loadKeypair, fmtUsd } from "./env";

const admin = loadKeypair();
const c = clientFor(admin);
const mint = new PublicKey(process.env.NEXT_PUBLIC_COLLATERAL_MINT ?? DEVNET_USDC_MINT.toBase58());
const keeper = new PublicKey(process.env.KEEPER_PUBKEY ?? admin.publicKey.toBase58());
const timelock = Number(process.env.POLICY_TIMELOCK_SECS ?? 3600);

async function main() {
  console.log(`program  ${c.programId.toBase58()}\nadmin    ${admin.publicKey.toBase58()}\nmint     ${mint.toBase58()}\nkeeper   ${keeper.toBase58()}`);

  if (!(await c.fetchConfig())) {
    const sig = await c.program.methods
      .initialize(new BN(timelock))
      .accountsPartial({
        admin: admin.publicKey,
        config: c.configAddress(),
        collateralMint: mint,
        vault: c.vaultAddress(),
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    console.log(`initialized config (policy timelock ${timelock}s): ${sig}`);
  } else console.log("config exists");

  let livePrice: bigint;
  try {
    livePrice = (await fetchHermesPrice()).price;
    console.log(`Pyth Hermes SOL/USD: ${fmtUsd(livePrice)}`);
  } catch (e) {
    livePrice = BigInt(Math.round(Number(process.env.INITIAL_PRICE ?? 150) * 1e6)); console.log(`Hermes unavailable (${e}); using INITIAL_PRICE ${fmtUsd(livePrice)}`);
  }

  const markets = [
    { index: MARKET_INDEX.SOL_PERP, symbol: "SOL-PERP", oracle: keeper, demo: false, maxAge: 120 },
    { index: MARKET_INDEX.SOL_DEMO, symbol: "SOL-DEMO", oracle: admin.publicKey, demo: true, maxAge: 86_400 },
  ];
  for (const m of markets) {
    if (await c.fetchMarket(m.index)) {
      console.log(`market ${m.symbol} exists`);
      continue;
    }
    const sig = await c.program.methods
      .createMarket({
        index: m.index,
        symbol: encodeSymbol(m.symbol),
        oracleAuthority: m.oracle,
        isDemoOracle: m.demo,
        initialPrice: new BN(livePrice.toString()),
        maxPriceAgeSecs: m.maxAge,
        takerFeeBps: 5,
        maintMarginBps: 500,
        slippageBufferBps: 10,
        maxLeverageBps: 100_000,
        lotSize: new BN(1_000_000),
        minNotional: new BN(1_000_000),
      })
      .accountsPartial({ admin: admin.publicKey, config: c.configAddress(), market: c.marketAddress(m.index) })
      .rpc();
    console.log(`created ${m.symbol}: ${sig}`);
  }

  const fund = Number(process.env.HOUSE_FUND_USDC ?? 0);
  if (fund > 0) {
    const sig = await c.program.methods
      .fundHouse(new BN(Math.round(fund * 1e6)))
      .accountsPartial({
        signer: admin.publicKey,
        config: c.configAddress(),
        vault: c.vaultAddress(),
        collateralMint: mint,
        signerTokenAccount: getAssociatedTokenAddressSync(mint, admin.publicKey),
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .rpc();
    console.log(`funded house with ${fund} USDC: ${sig}`);
  }
  const cfg = (await c.fetchConfig())!;
  console.log(`house pool ${fmtUsd(cfg.houseBalance)}, user collateral ${fmtUsd(cfg.totalUserCollateral)}`);
}

main().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
