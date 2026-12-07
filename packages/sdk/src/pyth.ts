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
  try {
    return await fetchHermesPriceRaw(feedId, base);
  } catch {
    try {
      return await fetchBinancePrice();
    } catch {
      return fetchCoinbasePrice();
    }
  }
}

/** Last-resort live price: Coinbase public spot price, no API key needed. */
export async function fetchCoinbasePrice(pair = "SOL-USD"): Promise<HermesPrice> {
  const res = await fetch(`https://api.coinbase.com/v2/prices/${pair}/spot`);
  if (!res.ok) throw new Error(`Coinbase ${res.status}`);
  const j = (await res.json()) as any;
  return { price: BigInt(Math.round(Number(j.data.amount) * 1e6)), conf: 0n, publishTime: Math.floor(Date.now() / 1000) };
}

const BINANCE = "https://data-api.binance.vision/api/v3";

/** Fallback live price: Binance public market data (SOLUSDT), no API key needed. */
export async function fetchBinancePrice(symbol = "SOLUSDT"): Promise<HermesPrice> {
  const res = await fetch(`${BINANCE}/ticker/price?symbol=${symbol}`);
  if (!res.ok) throw new Error(`Binance ${res.status}`);
  const j = (await res.json()) as any;
  return { price: BigInt(Math.round(Number(j.price) * 1e6)), conf: 0n, publishTime: Math.floor(Date.now() / 1000) };
}

/** Fallback candles: Binance public klines (SOLUSDT). */
export async function fetchBinanceCandles(resolutionMinutes = 5, lookbackHours = 24, symbol = "SOLUSDT"): Promise<Candle[]> {
  const interval = resolutionMinutes >= 60 ? "1h" : `${resolutionMinutes}m`;
  const limit = Math.min(1000, Math.ceil((lookbackHours * 60) / resolutionMinutes));
  const res = await fetch(`${BINANCE}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`);
  if (!res.ok) throw new Error(`Binance ${res.status}`);
  const rows = (await res.json()) as any[];
  return rows.map((r) => ({ time: Math.floor(r[0] / 1000), open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] }));
}

async function fetchHermesPriceRaw(feedId: string, base: string): Promise<HermesPrice> {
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
  /** base-asset volume, when the source provides it */
  volume?: number;
}

/** OHLC history from Pyth Benchmarks (TradingView-compatible shim). */
export async function fetchPythCandles(resolutionMinutes = 5, lookbackHours = 24, symbol = "Crypto.SOL/USD"): Promise<Candle[]> {
  try {
    const c = await fetchPythCandlesRaw(resolutionMinutes, lookbackHours, symbol);
    if (c.length) return c;
  } catch {
    /* fall through */
  }
  return fetchBinanceCandles(resolutionMinutes, lookbackHours);
}

async function fetchPythCandlesRaw(resolutionMinutes: number, lookbackHours: number, symbol: string): Promise<Candle[]> {
  const to = Math.floor(Date.now() / 1000);
  const from = to - lookbackHours * 3600;
  const url = `https://benchmarks.pyth.network/v1/shims/tradingview/history?symbol=${encodeURIComponent(symbol)}&resolution=${resolutionMinutes}&from=${from}&to=${to}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Pyth benchmarks ${res.status}`);
  const j = (await res.json()) as any;
  if (j.s !== "ok") return [];
  return (j.t as number[]).map((t, i) => ({ time: t, open: j.o[i], high: j.h[i], low: j.l[i], close: j.c[i] }));
}
