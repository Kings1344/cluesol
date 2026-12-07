import {
  cooldownRemaining,
  fee,
  liquidationPrice,
  lossToday,
  notional,
  riskAmount,
  rollDay,
  Side,
  type MarketParams,
  type OrderRequest,
  type Policy,
  type RiskState,
} from "@cluesol/risk";
import { fmtLev, fmtUsd, fmtDuration } from "./utils";

export type RuleStatus = "pass" | "fail" | "na";
export interface RuleCheck {
  id: string;
  label: string;
  status: RuleStatus;
  detail: string;
}

/**
 * Evaluates each risk control independently for the pre-trade checklist (plus free collateral).
 * Display only — the program runs the authoritative check (in a fixed order) on submit.
 */
export function evaluateRules(
  m: MarketParams,
  p: Policy,
  state: RiskState,
  o: OrderRequest,
  price: bigint,
  now: bigint,
  freeCollateral: bigint,
): RuleCheck[] {
  const s = rollDay(state, now);
  const out: RuleCheck[] = [];
  const n = o.size > 0n ? notional(o.size, price) : 0n;
  const maint = fee(n, m.maintMarginBps);

  const cd = cooldownRemaining(s, now);
  out.push({ id: "cooldown", label: "No active cooldown", status: cd > 0n ? "fail" : "pass", detail: cd > 0n ? `${fmtDuration(Number(cd))} left` : `${s.consecutiveLosses}/${p.maxConsecutiveLosses} losses in a row` });

  const stopSideOk = o.stopPrice === 0n ? !p.requireStopLoss : o.side === Side.Long ? o.stopPrice < price : o.stopPrice > price;
  out.push({
    id: "stop",
    label: p.requireStopLoss ? "Stop-loss set (required)" : "Stop-loss",
    status: stopSideOk ? (o.stopPrice === 0n ? "na" : "pass") : "fail",
    detail: o.stopPrice === 0n ? (p.requireStopLoss ? "missing" : "none") : stopSideOk ? "valid side" : o.side === Side.Long ? "must be below entry" : "must be above entry",
  });

  const lev = o.margin > 0n && n > 0n ? (n * 10_000n + o.margin - 1n) / o.margin : 0n;
  const levCap = BigInt(Math.min(p.maxLeverageBps, m.maxLeverageBps));
  out.push({ id: "leverage", label: "Leverage within limit", status: o.size === 0n ? "na" : lev <= levCap && o.margin > maint ? "pass" : "fail", detail: `${fmtLev(lev)} / ${fmtLev(levCap)}` });

  let risk = 0n;
  try {
    risk = o.size > 0n ? riskAmount(m, o.side, o.size, price, o.margin, o.stopPrice) : 0n;
  } catch {
    /* overflow on absurd input */
  }
  out.push({ id: "risk", label: "Trade risk within limit", status: o.size === 0n ? "na" : risk <= p.maxLossPerTrade ? "pass" : "fail", detail: `${fmtUsd(risk)} / ${fmtUsd(p.maxLossPerTrade)}` });

  const lost = lossToday(s);
  const remaining = p.dailyLossLimit > lost + s.openRisk ? p.dailyLossLimit - lost - s.openRisk : 0n;
  out.push({
    id: "daily",
    label: "Daily loss allowance",
    status: o.size === 0n ? "na" : lost < p.dailyLossLimit && risk <= remaining ? "pass" : "fail",
    detail: `${fmtUsd(risk)} of ${fmtUsd(remaining)} left today`,
  });

  let liqOk: RuleStatus = "na";
  let liqDetail = "—";
  if (o.size > 0n && o.margin > maint && o.stopPrice !== 0n) {
    const liq = liquidationPrice(o.side, o.size, price, o.margin, maint);
    const buffer = (price * BigInt(p.minLiqBufferBps) + 9_999n) / 10_000n;
    const gap = o.side === Side.Long ? o.stopPrice - liq : liq - o.stopPrice;
    liqOk = gap >= buffer ? "pass" : "fail";
    liqDetail = gap < 0n ? `stop is past liquidation` : `gap ${fmtUsd(gap)} (min ${fmtUsd(buffer)})`;
  }
  out.push({ id: "liq", label: "Liquidation buffer", status: liqOk, detail: liqDetail });

  const cost = o.margin + fee(n, m.takerFeeBps);
  out.push({ id: "collateral", label: "Free collateral", status: o.size === 0n ? "na" : cost <= freeCollateral ? "pass" : "fail", detail: `${fmtUsd(cost)} needed / ${fmtUsd(freeCollateral)}` });

  return out;
}
