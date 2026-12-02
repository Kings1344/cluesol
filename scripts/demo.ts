/**
 * Scripted hackathon demo on the SOL-DEMO market (operator-controlled price).
 *
 *   ANCHOR_WALLET=<operator = SOL-DEMO oracle authority> TRADER_KEYPAIR=<trader json> pnpm demo
 *
 * The trader needs devnet SOL and ≥ $200 devnet USDC (https://faucet.circle.com).
 * Every step hits the deployed program; the final rejection comes from the program.
 */
import { DEMO_POLICY, Side, notional, sizeForRisk, usd } from "@cluesol/risk";
import { CluesolTxError, MARKET_INDEX } from "@cluesol/sdk";
import { clientFor, fmtUsd, loadKeypair } from "./env";

const operator = clientFor(loadKeypair());
const trader = clientFor(loadKeypair(process.env.TRADER_KEYPAIR ?? process.env.ANCHOR_WALLET));
const M = MARKET_INDEX.SOL_DEMO;
const cluster = process.env.NEXT_PUBLIC_SOLANA_CLUSTER ?? "devnet";
const explorer = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=${cluster}`;
const step = (n: number, s: string) => console.log(`\n\x1b[32m[${n}]\x1b[0m ${s}`);

async function openValid() {
  await operator.updatePrice(M, usd(150));
  const m = (await trader.fetchMarket(M))!;
  const s = sizeForRisk(m.params, DEMO_POLICY, Side.Long, usd(150), usd(147), usd(10));
  const { signature } = await trader.openPosition({ marketIndex: M, side: Side.Long, size: s.size, margin: s.margin, stopPrice: usd(147), takeProfitPrice: usd(156), acceptablePrice: usd(150.5) });
  const [pos] = await trader.fetchPositions(trader.wallet);
  console.log(`  opened ${Number(pos.size) / 1e9} SOL long @ ${fmtUsd(pos.entryPrice)}, stop $147, ${Number(pos.leverageBps) / 1e4}x, risk ${fmtUsd(pos.riskAmount)}, liq ${fmtUsd(pos.liqPrice)}`);
  console.log(`  ${explorer(signature)}`);
  return pos;
}

async function stopOut() {
  await operator.updatePrice(M, usd(146.9));
  const [pos] = await trader.fetchPositions(trader.wallet);
  const sig = await operator.executeTrigger(pos);
  const p = (await trader.fetchProfile())!;
  console.log(`  keeper executed stop-loss at $146.90 → loss streak ${p.state.consecutiveLosses}, today ${fmtUsd(p.state.dailyRealizedPnl)}`);
  console.log(`  ${explorer(sig)}`);
}

async function main() {
  console.log(`Cluesol demo — program ${trader.programId.toBase58()}, trader ${trader.wallet.toBase58()}`);

  step(1, "Wallet connected");
  step(2, "Configure rules: $10/trade, 5x, $30/day, 2 losses → 30 min cooldown, stop-loss required");
  let p = await trader.fetchProfile();
  if (!p) {
    await trader.initializeProfile(DEMO_POLICY);
    p = (await trader.fetchProfile())!;
  } else console.log("  profile already exists (it can never be reset) — reusing it");
  if (p.state.cooldownUntil > BigInt(Math.floor(Date.now() / 1000))) {
    console.log("  this wallet is already in cooldown; use a fresh TRADER_KEYPAIR to replay the full story");
  }
  if (p.freeCollateral < usd(200)) await trader.deposit(usd(200) - p.freeCollateral);
  console.log(`  free collateral ${fmtUsd((await trader.fetchProfile())!.freeCollateral)}`);

  step(3, "Open a valid SOL long");
  await openValid();
  step(4, "Position closes at a loss");
  await stopOut();
  step(5, "Open another valid position");
  await openValid();
  step(6, "Second loss");
  await stopOut();

  step(7, "Cooldown activated on-chain");
  p = (await trader.fetchProfile())!;
  const secs = Number(p.state.cooldownUntil) - Math.floor(Date.now() / 1000);
  console.log(`  cooldown_until=${p.state.cooldownUntil} (${Math.ceil(secs / 60)} min remaining)`);

  step(8, "Attempt a 10x revenge trade");
  await operator.updatePrice(M, usd(150));
  const m = (await trader.fetchMarket(M))!;
  const s = sizeForRisk(m.params, DEMO_POLICY, Side.Long, usd(150), usd(147), usd(10));
  const margin10x = notional(s.size, usd(150)) / 10n;
  try {
    await trader.openPosition(
      { marketIndex: M, side: Side.Long, size: s.size, margin: margin10x, stopPrice: usd(147), takeProfitPrice: 0n, acceptablePrice: 0n },
      { recordOnchain: true },
    );
    console.log("  !! unexpected: trade was accepted");
    process.exit(1);
  } catch (e) {
    if (!(e instanceof CluesolTxError)) throw e;
    step(9, "Rejected by the Cluesol program:");
    console.log("\n  \x1b[41m\x1b[97m TRADE REJECTED \x1b[0m");
    console.log(`  ${e.parsed.message}`);
    console.log(`  error ${e.parsed.name} (${e.parsed.code})`);
    for (const l of e.parsed.logs.filter((l) => l.includes("Program log"))) console.log(`    ${l}`);
    if (e.parsed.signature) console.log(`  failed tx recorded on-chain: ${explorer(e.parsed.signature)}`);
  }
}

main().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
