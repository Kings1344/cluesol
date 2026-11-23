/**
 * @cluesol/risk — exact BigInt mirror of crates/cluesol-risk (Rust).
 *
 * The frontend uses this to preview trades; the on-chain program uses the Rust
 * crate to enforce them. `test/vectors.csv` is generated from the Rust crate and
 * `test/risk.test.ts` asserts that every line is reproduced exactly here.
 *
 * Units: quote = micro-USD (1e6), price = micro-USD per whole base unit,
 * size = base units with 9 decimals, ratios in bps (10_000 = 100% / 1x).
 */

export const PRICE_PRECISION = 1_000_000n;
export const BASE_PRECISION = 1_000_000_000n;
export const BPS = 10_000n;
export const SECONDS_PER_DAY = 86_400n;

export const MAX_POLICY_LEVERAGE_BPS = 500_000;
export const MIN_POLICY_LEVERAGE_BPS = 10_000;
export const MAX_CONSECUTIVE_LOSSES = 20;
export const MAX_COOLDOWN_SECS = 7 * 24 * 3_600;
export const MAX_LIQ_BUFFER_BPS = 5_000;

export enum Side {
  Long = 0,
  Short = 1,
}

export type RiskErrorName =
  | "MathOverflow"
  | "InvalidSize"
  | "CooldownActive"
  | "StopLossRequired"
  | "InvalidStopLoss"
  | "InvalidTakeProfit"
  | "InsufficientMargin"
  | "MaxLeverageExceeded"
  | "TradeRiskExceeded"
  | "DailyLossLimitReached"
  | "DailyRiskExceeded"
  | "LiquidationSafety"
  | "InvalidPolicy"
  | "SlippageExceeded";

export class RiskError extends Error {
  constructor(public readonly code: RiskErrorName) {
    super(code);
    this.name = "RiskError";
  }
}

export interface MarketParams {
  takerFeeBps: number;
  maintMarginBps: number;
  slippageBufferBps: number;
  maxLeverageBps: number;
  lotSize: bigint;
  minNotional: bigint;
}

export interface Policy {
  maxLossPerTrade: bigint;
  maxLeverageBps: number;
  dailyLossLimit: bigint;
  maxConsecutiveLosses: number;
  cooldownSecs: number;
  requireStopLoss: boolean;
  minLiqBufferBps: number;
}

export interface RiskState {
  dailyRealizedPnl: bigint;
  dayIndex: bigint;
  consecutiveLosses: number;
  cooldownUntil: bigint;
  openRisk: bigint;
}

export interface OrderRequest {
  side: Side;
  size: bigint;
  margin: bigint;
  stopPrice: bigint;
  takeProfitPrice: bigint;
}

export interface TradeQuote {
  entryPrice: bigint;
  notional: bigint;
  openFee: bigint;
  maintMargin: bigint;
  liqPrice: bigint;
  riskAmount: bigint;
  leverageBps: bigint;
}

const U64_MAX = (1n << 64n) - 1n;
const I64_MAX = (1n << 63n) - 1n;
const I64_MIN = -(1n << 63n);
const U128_MAX = (1n << 128n) - 1n;

function fail(code: RiskErrorName): never {
  throw new RiskError(code);
}
function u64(x: bigint): bigint {
  if (x < 0n || x > U64_MAX) fail("MathOverflow");
  return x;
}
function i64(x: bigint): bigint {
  if (x < I64_MIN || x > I64_MAX) fail("MathOverflow");
  return x;
}
function mulDivFloor(a: bigint, b: bigint, d: bigint): bigint {
  if (d === 0n) fail("MathOverflow");
  const p = a * b;
  if (p > U128_MAX) fail("MathOverflow");
  return p / d;
}
function mulDivCeil(a: bigint, b: bigint, d: bigint): bigint {
  if (d === 0n) fail("MathOverflow");
  const p = a * b;
  if (p > U128_MAX) fail("MathOverflow");
  return p / d + (p % d === 0n ? 0n : 1n);
}
const absDiff = (a: bigint, b: bigint) => (a > b ? a - b : b - a);
const max = (...xs: bigint[]) => xs.reduce((a, b) => (a > b ? a : b));

export function notional(size: bigint, price: bigint): bigint {
  return u64(mulDivFloor(size, price, BASE_PRECISION));
}

export function fee(n: bigint, feeBps: number): bigint {
  return u64(mulDivCeil(n, BigInt(feeBps), BPS));
}

export function pricePnl(side: Side, size: bigint, entry: bigint, exit: bigint): bigint {
  const up = exit >= entry;
  const diff = absDiff(exit, entry);
  const gain = side === Side.Long ? up : !up;
  const mag = gain ? mulDivFloor(size, diff, BASE_PRECISION) : mulDivCeil(size, diff, BASE_PRECISION);
  i64(mag);
  return gain ? mag : -mag;
}

export function liquidationPrice(side: Side, size: bigint, entry: bigint, margin: bigint, maint: bigint): bigint {
  if (size === 0n) fail("InvalidSize");
  if (margin <= maint) fail("InsufficientMargin");
  const dist = mulDivFloor(margin - maint, BASE_PRECISION, size);
  if (side === Side.Long) return u64(entry > dist ? entry - dist : 0n);
  return u64(entry + dist);
}

export function riskAmount(m: MarketParams, _side: Side, size: bigint, entry: bigint, margin: bigint, stop: bigint): bigint {
  const n = notional(size, entry);
  const openFee = fee(n, m.takerFeeBps);
  if (stop === 0n) return u64(margin + openFee);
  const priceLoss = u64(mulDivCeil(size, absDiff(stop, entry), BASE_PRECISION));
  const closeFee = fee(notional(size, stop), m.takerFeeBps);
  const slip = u64(mulDivCeil(n, BigInt(m.slippageBufferBps), BPS));
  return u64(priceLoss + openFee + closeFee + slip);
}

export function validatePolicy(p: Policy, marketCapBps: number): void {
  const ok =
    p.maxLossPerTrade > 0n &&
    p.maxLeverageBps >= MIN_POLICY_LEVERAGE_BPS &&
    p.maxLeverageBps <= MAX_POLICY_LEVERAGE_BPS &&
    p.maxLeverageBps <= Math.max(marketCapBps, MIN_POLICY_LEVERAGE_BPS) &&
    p.dailyLossLimit >= p.maxLossPerTrade &&
    p.maxConsecutiveLosses >= 1 &&
    p.maxConsecutiveLosses <= MAX_CONSECUTIVE_LOSSES &&
    p.cooldownSecs <= MAX_COOLDOWN_SECS &&
    p.minLiqBufferBps <= MAX_LIQ_BUFFER_BPS;
  if (!ok) fail("InvalidPolicy");
}

export function isLoosening(o: Policy, n: Policy): boolean {
  return (
    n.maxLossPerTrade > o.maxLossPerTrade ||
    n.maxLeverageBps > o.maxLeverageBps ||
    n.dailyLossLimit > o.dailyLossLimit ||
    n.maxConsecutiveLosses > o.maxConsecutiveLosses ||
    n.cooldownSecs < o.cooldownSecs ||
    (o.requireStopLoss && !n.requireStopLoss) ||
    n.minLiqBufferBps < o.minLiqBufferBps
  );
}

/** floor division matching Rust's i64::div_euclid for positive divisors */
export function dayIndex(now: bigint): bigint {
  const q = now / SECONDS_PER_DAY;
  return now % SECONDS_PER_DAY < 0n ? q - 1n : q;
}

export function rollDay(s: RiskState, now: bigint): RiskState {
  const today = dayIndex(now);
  return today !== s.dayIndex ? { ...s, dayIndex: today, dailyRealizedPnl: 0n } : { ...s };
}

export function cooldownRemaining(s: RiskState, now: bigint): bigint {
  return s.cooldownUntil > now ? s.cooldownUntil - now : 0n;
}

export function lossToday(s: RiskState): bigint {
  return s.dailyRealizedPnl < 0n ? -s.dailyRealizedPnl : 0n;
}

export function validateOrder(m: MarketParams, p: Policy, state: RiskState, o: OrderRequest, oraclePrice: bigint, now: bigint): TradeQuote {
  const s = rollDay(state, now);
  if (oraclePrice === 0n || o.size === 0n || (m.lotSize > 0n && o.size % m.lotSize !== 0n)) fail("InvalidSize");
  const entry = oraclePrice;
  const n = notional(o.size, entry);
  if (n < m.minNotional || n === 0n) fail("InvalidSize");

  if (cooldownRemaining(s, now) > 0n) fail("CooldownActive");

  if (o.stopPrice === 0n) {
    if (p.requireStopLoss) fail("StopLossRequired");
  } else {
    const valid = o.side === Side.Long ? o.stopPrice < entry : o.stopPrice > entry;
    if (!valid) fail("InvalidStopLoss");
  }
  if (o.takeProfitPrice !== 0n) {
    const valid = o.side === Side.Long ? o.takeProfitPrice > entry : o.takeProfitPrice < entry;
    if (!valid) fail("InvalidTakeProfit");
  }

  const maint = fee(n, m.maintMarginBps);
  if (o.margin <= maint) fail("InsufficientMargin");
  const leverageBps = u64(mulDivCeil(n, BPS, o.margin));
  if (leverageBps > BigInt(p.maxLeverageBps) || leverageBps > BigInt(m.maxLeverageBps)) fail("MaxLeverageExceeded");

  const risk = riskAmount(m, o.side, o.size, entry, o.margin, o.stopPrice);
  if (risk > p.maxLossPerTrade) fail("TradeRiskExceeded");

  const lost = lossToday(s);
  if (lost >= p.dailyLossLimit) fail("DailyLossLimitReached");
  if (lost + s.openRisk + risk > p.dailyLossLimit) fail("DailyRiskExceeded");

  const liq = liquidationPrice(o.side, o.size, entry, o.margin, maint);
  if (o.stopPrice !== 0n) {
    const buffer = u64(mulDivCeil(entry, BigInt(p.minLiqBufferBps), BPS));
    const safe =
      o.side === Side.Long
        ? o.stopPrice >= liq && o.stopPrice - liq >= buffer
        : liq >= o.stopPrice && liq - o.stopPrice >= buffer;
    if (!safe) fail("LiquidationSafety");
  }

  return {
    entryPrice: entry,
    notional: n,
    openFee: fee(n, m.takerFeeBps),
    maintMargin: maint,
    liqPrice: liq,
    riskAmount: risk,
    leverageBps,
  };
}

/** Non-throwing wrapper for UI previews. */
export function tryValidateOrder(
  ...args: Parameters<typeof validateOrder>
): { ok: true; quote: TradeQuote } | { ok: false; error: RiskErrorName } {
  try {
    return { ok: true, quote: validateOrder(...args) };
  } catch (e) {
    if (e instanceof RiskError) return { ok: false, error: e.code };
    throw e;
  }
}

export function checkAcceptablePrice(side: Side, oraclePrice: bigint, acceptable: bigint): void {
  if (acceptable === 0n) return;
  const ok = side === Side.Long ? oraclePrice <= acceptable : oraclePrice >= acceptable;
  if (!ok) fail("SlippageExceeded");
}

export interface SizingResult {
  size: bigint;
  margin: bigint;
}

export function sizeForRisk(m: MarketParams, p: Policy, side: Side, entry: bigint, stop: bigint, riskBudget: bigint): SizingResult {
  if (entry === 0n || stop === 0n || riskBudget === 0n) fail("InvalidSize");
  const valid = side === Side.Long ? stop < entry : stop > entry;
  if (!valid) fail("InvalidStopLoss");
  const lot = m.lotSize > 1n ? m.lotSize : 1n;
  const diff = absDiff(stop, entry);
  const perUnit =
    diff * BPS + entry * BigInt(m.takerFeeBps) + stop * BigInt(m.takerFeeBps) + entry * BigInt(m.slippageBufferBps);
  const raw = mulDivFloor(riskBudget, BASE_PRECISION * BPS, perUnit);
  let size = (raw / lot) * lot;
  let guard = 0;
  while (size > 0n) {
    const r = riskAmount(m, side, u64(size), entry, 1n, stop);
    if (r <= riskBudget) break;
    size -= lot;
    if (++guard > 10_000) fail("MathOverflow");
  }
  if (size === 0n) fail("InvalidSize");
  size = u64(size);
  const n = notional(size, entry);
  const maint = fee(n, m.maintMarginBps);
  const cap = BigInt(Math.min(p.maxLeverageBps, m.maxLeverageBps));
  const byLeverage = mulDivCeil(n, BPS, cap);
  const buffer = mulDivCeil(entry, BigInt(p.minLiqBufferBps), BPS);
  const byBuffer = maint + mulDivCeil(size, diff + buffer, BASE_PRECISION) + 1n;
  const margin = max(byLeverage, byBuffer, maint + 1n);
  return { size, margin: u64(margin) };
}

export function settle(
  m: MarketParams,
  side: Side,
  size: bigint,
  entry: bigint,
  exit: bigint,
  margin: bigint,
  openFee: bigint,
): { payout: bigint; realizedPnl: bigint; closeFee: bigint } {
  const pnl = pricePnl(side, size, entry, exit);
  const closeFee = fee(notional(size, exit), m.takerFeeBps);
  const equity = margin + pnl - closeFee;
  const payout = equity > 0n ? u64(equity) : 0n;
  const realizedPnl = i64(pnl - closeFee - openFee);
  return { payout, realizedPnl, closeFee };
}

export type Trigger = "None" | "StopLoss" | "TakeProfit" | "Liquidation";

export function checkTrigger(side: Side, price: bigint, stop: bigint, tp: bigint, liq: bigint): Trigger {
  if (side === Side.Long) {
    if (price <= liq) return "Liquidation";
    if (stop !== 0n && price <= stop) return "StopLoss";
    if (tp !== 0n && price >= tp) return "TakeProfit";
    return "None";
  }
  if (price >= liq) return "Liquidation";
  if (stop !== 0n && price >= stop) return "StopLoss";
  if (tp !== 0n && price <= tp) return "TakeProfit";
  return "None";
}

/** Reward-to-risk ratio for display (reward to take-profit vs. full estimated risk). */
export function rewardToRisk(m: MarketParams, side: Side, size: bigint, entry: bigint, tp: bigint, risk: bigint): number | null {
  if (tp === 0n || risk === 0n) return null;
  const gross = pricePnl(side, size, entry, tp);
  const fees = fee(notional(size, entry), m.takerFeeBps) + fee(notional(size, tp), m.takerFeeBps);
  const net = gross - fees;
  return Number((net * 1000n) / risk) / 1000;
}

// ---------------------------------------------------------------- formatting helpers

export const usd = (x: number) => BigInt(Math.round(x * 1e6));
export const fromUsd = (x: bigint) => Number(x) / 1e6;
export const toBase = (x: number) => BigInt(Math.round(x * 1e9));
export const fromBase = (x: bigint) => Number(x) / 1e9;
export const leverageX = (bps: bigint | number) => Number(bps) / 10_000;

/** Human-readable rejection messages, shared by the SDK error mapper and the UI. */
export const RISK_ERROR_MESSAGES: Record<RiskErrorName, string> = {
  MathOverflow: "Arithmetic overflow while validating the trade.",
  InvalidSize: "Invalid position size.",
  CooldownActive: "Cooldown active.",
  StopLossRequired: "Stop-loss required.",
  InvalidStopLoss: "Stop-loss must be below entry for longs and above entry for shorts.",
  InvalidTakeProfit: "Take-profit must be above entry for longs and below entry for shorts.",
  InsufficientMargin: "Margin does not cover maintenance requirement.",
  MaxLeverageExceeded: "Maximum leverage exceeded.",
  TradeRiskExceeded: "Trade risk exceeds your configured limit.",
  DailyLossLimitReached: "Daily loss limit reached.",
  DailyRiskExceeded: "Trade risk exceeds your remaining daily loss allowance.",
  LiquidationSafety: "Liquidation safety requirement not satisfied.",
  InvalidPolicy: "Invalid risk policy.",
  SlippageExceeded: "Price moved beyond your acceptable price.",
};

/** Default market parameters matching the deployed demo markets (see scripts/init-devnet.ts). */
export const DEFAULT_MARKET: MarketParams = {
  takerFeeBps: 5,
  maintMarginBps: 500,
  slippageBufferBps: 10,
  maxLeverageBps: 200_000,
  lotSize: 1_000_000n,
  minNotional: 1_000_000n,
};

export const DEMO_POLICY: Policy = {
  maxLossPerTrade: usd(10),
  maxLeverageBps: 50_000,
  dailyLossLimit: usd(30),
  maxConsecutiveLosses: 2,
  cooldownSecs: 1_800,
  requireStopLoss: true,
  minLiqBufferBps: 100,
};
