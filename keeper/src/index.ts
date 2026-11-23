/**
 * Cluesol keeper.
 *
 *  1. Relays the Pyth Hermes SOL/USD price to every non-demo market whose
 *     oracle authority is this keeper (SOL-PERP).
 *  2. Scans all open positions and executes stop-loss / take-profit /
 *     liquidation via the permissionless `execute_trigger` instruction.
 *
 * Execution happens at the current on-chain price, which can be worse than the
 * stop when price gaps between updates. Run: `pnpm keeper`.
 */
import { checkTrigger } from "@cluesol/risk";
import { CluesolTxError, fetchHermesPrice } from "@cluesol/sdk";
import { clientFor, fmtUsd, loadKeypair } from "../../scripts/env";

const kp = loadKeypair(process.env.KEEPER_KEYPAIR);
const c = clientFor(kp);
const INTERVAL = Number(process.env.KEEPER_INTERVAL_MS ?? 5_000);
const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);

async function tick() {
  const markets = await c.fetchMarkets();

  for (const m of markets) {
    if (m.isDemoOracle || !m.active || !m.oracleAuthority.equals(kp.publicKey)) continue;
    try {
      const { price, publishTime } = await fetchHermesPrice();
      if (Date.now() / 1000 - publishTime > 60) {
        log(`skip ${m.symbol}: Hermes price is stale (${publishTime})`);
        continue;
      }
      if (price !== m.price) {
        await c.updatePrice(m.index, price);
        m.price = price;
      }
    } catch (e) {
      log(`price relay failed for ${m.symbol}:`, (e as Error).message);
    }
  }

  const byAddr = new Map(markets.map((m) => [m.address.toBase58(), m]));
  for (const pos of await c.fetchPositions()) {
    const m = byAddr.get(pos.market.toBase58());
    if (!m) continue;
    const trig = checkTrigger(pos.side, m.price, pos.stopPrice, pos.takeProfitPrice, pos.liqPrice);
    if (trig === "None") continue;
    try {
      const sig = await c.executeTrigger(pos);
      log(`${trig} executed for ${pos.owner.toBase58().slice(0, 6)}… #${pos.id} at ${fmtUsd(m.price)}: ${sig}`);
    } catch (e) {
      const msg = e instanceof CluesolTxError ? e.parsed.message : (e as Error).message;
      log(`trigger failed for #${pos.id}: ${msg}`);
    }
  }
}

log(`keeper ${kp.publicKey.toBase58()} on program ${c.programId.toBase58()}, every ${INTERVAL}ms`);
for (;;) {
  await tick().catch((e) => log("tick error:", e));
  await new Promise((r) => setTimeout(r, INTERVAL));
}
