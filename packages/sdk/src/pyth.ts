/** Pyth price feed id for SOL/USD (used by the keeper and the UI chart). */
export const PYTH_SOL_USD_FEED_ID = "0xef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d";
export const PYTH_HERMES_URL = "https://hermes.pyth.network";

export interface HermesPrice {
  /** micro-USD per whole base unit, matching on-chain price units */
  price: bigint;
  /** confidence interval, micro-USD */
  conf: bigint;
  publishTime: number;
}

/** Converts a Pyth (price, expo) pair to Cluesol's 6-decimal price units. */
export function pythToMicro(price: bigint, expo: number): bigint {
  const shift = expo + 6;
  if (shift >= 0) return price * 10n ** BigInt(shift);
  return price / 10n ** BigInt(-shift);
}

/** Latest price from Pyth Hermes (off-chain HTTP). The keeper relays this to the SOL-PERP market. */
export async function fetchHermesPrice(feedId = PYTH_SOL_USD_FEED_ID, base = PYTH_HERMES_URL): Promise<HermesPrice> {
  const res = await fetch(`${base}/v2/updates/price/latest?ids[]=${feedId}&parsed=true`);
  if (!res.ok) throw new Error(`Hermes ${res.status}`);
  const j = (await res.json()) as any;
  const p = j?.parsed?.[0]?.price;
  if (!p) throw new Error("Hermes: no price in response");
  return {
    price: pythToMicro(BigInt(p.price), Number(p.expo)),
    conf: pythToMicro(BigInt(p.conf), Number(p.expo)),
    publishTime: Number(p.publish_time),
  };
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/** OHLC history from Pyth Benchmarks (TradingView-compatible shim). */
export async function fetchPythCandles(resolutionMinutes = 5, lookbackHours = 24, symbol = "Crypto.SOL/USD"): Promise<Candle[]> {
  const to = Math.floor(Date.now() / 1000);
  const from = to - lookbackHours * 3600;
  const url = `https://benchmarks.pyth.network/v1/shims/tradingview/history?symbol=${encodeURIComponent(symbol)}&resolution=${resolutionMinutes}&from=${from}&to=${to}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pyth benchmarks ${res.status}`);
  const j = (await res.json()) as any;
  if (j.s !== "ok") return [];
  return (j.t as number[]).map((t, i) => ({ time: t, open: j.o[i], high: j.h[i], low: j.l[i], close: j.c[i] }));
}
