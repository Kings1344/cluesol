/**
 * Cluesol keeper.
 *
 *  1. Relays the live SOL/USD price (Pyth Hermes, with Binance and Coinbase
 *     fallbacks) to every non-demo market whose oracle authority is this keeper
 *     (SOL-PERP). The price is re-posted at least every KEEPER_REFRESH_SECS even
 *     when unchanged, so it never goes stale.
 *  1b. Keeps demo markets (SOL-DEMO) alive by re-posting their CURRENT price
 *     before it expires. It never changes the demo price; `pnpm set-price` does.
 *  2. Scans all open positions and executes stop-loss / take-profit /
 *     liquidation via the permissionless `execute_trigger` instruction.
 *
 * Execution happens at the current on-chain price, which can be worse than the
 * stop when price gaps between updates. Run: `pnpm keeper`.
 */
import { checkTrigger } from "@cluesol/risk";
import { CluesolTxError, fetchHermesPrice } from "@cluesol/sdk";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { clientFor, fmtUsd, loadKeypair } from "../../scripts/env";

const localKeeper = `${homedir()}/.config/solana/cluesol-keeper.json`;
const kp = loadKeypair(process.env.KEEPER_KEYPAIR ?? (existsSync(localKeeper) ? localKeeper : undefined));
const c = clientFor(kp);
const INTERVAL = Number(process.env.KEEPER_INTERVAL_MS ?? 5_000);
/** Re-post the live price at least this often (must be below the market's max price age). */
const REFRESH_SECS = Number(process.env.KEEPER_REFRESH_SECS ?? 60);
/** Re-post a demo market's unchanged price once it is this old (its max age is 24h). */
const DEMO_REFRESH_SECS = Number(process.env.KEEPER_DEMO_REFRESH_SECS ?? 6 * 3600);
/** Exit cleanly after this long (used by the GitHub Actions runner, which has a 6h job limit). 0 = forever. */
const MAX_RUNTIME_MS = Number(process.env.KEEPER_MAX_RUNTIME_MS ?? 0);
const STARTED = Date.now();
const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);

async function tick() {
  const markets = await c.fetchMarkets();

  const nowSecs = Math.floor(Date.now() / 1000);
  for (const m of markets) {
    if (!m.active || !m.oracleAuthority.equals(kp.publicKey)) continue;
    const age = nowSecs - m.priceTs;
    if (m.isDemoOracle) {
      if (age >= Math.min(DEMO_REFRESH_SECS, m.maxPriceAgeSecs - 600)) {
        try {
          await c.updatePrice(m.index, m.price);
          log(`kept ${m.symbol} alive at ${fmtUsd(m.price)} (was ${age}s old)`);
        } catch (e) {
          log(`demo keep-alive failed for ${m.symbol}:`, (e as Error).message);
        }
      }
      continue;
    }
    try {
      const { price, publishTime } = await fetchHermesPrice();
      if (nowSecs - publishTime > 60) {
        log(`skip ${m.symbol}: source price is stale (${publishTime})`);
        continue;
      }
      if (price !== m.price || age >= REFRESH_SECS) {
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
  if (MAX_RUNTIME_MS > 0 && Date.now() - STARTED > MAX_RUNTIME_MS) {
    log("max runtime reached, exiting so the next scheduled run takes over");
    process.exit(0);
  }
  await tick().catch((e) => log("tick error:", e));
  await new Promise((r) => setTimeout(r, INTERVAL));
}
