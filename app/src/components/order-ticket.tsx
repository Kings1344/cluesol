"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Loader2, Minus, ShieldCheck, X } from "lucide-react";
import {
  fee as feeOf,
  liquidationPrice,
  lossToday,
  notional,
  riskAmount,
  rewardToRisk,
  rollDay,
  Side,
  sizeForRisk,
  tryValidateOrder,
  RiskError,
  RISK_ERROR_MESSAGES,
  type OrderRequest,
} from "@cluesol/risk";
import type { MarketView } from "@cluesol/sdk";
import { Button, Toggle } from "@/components/ui";
import { TxFeedback } from "@/components/tx-feedback";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { useTx } from "@/hooks/use-tx";
import { evaluateRules, type RuleCheck } from "@/lib/rules";
import { unrealized } from "@/components/positions-table";
import { cn, fmtLev, fmtPrice, fmtSignedUsd, fmtSize, fmtUsd, microToInput, parseUsd } from "@/lib/utils";

export interface TicketPreview {
  stop?: bigint;
  tp?: bigint;
  liq?: bigint;
}

type Mode = "risk" | "size";
type Verdict = "permitted" | "warning" | "rejected" | "pending";

function NumField({ label, value, onChange, suffix, prefix, hint, id }: { label: string; value: string; onChange: (v: string) => void; suffix?: string; prefix?: string; hint?: string; id: string }) {
  return (
    <label htmlFor={id} className="block">
      <div className="mb-1 flex justify-between text-[12px] text-ink-400">
        <span>{label}</span>
        {hint && <span>{hint}</span>}
      </div>
      <div className="flex h-10 items-center rounded-md border border-ink-700 bg-ink-850 px-3 focus-within:border-emerald-500/60">
        {prefix && <span className="mr-1.5 text-[13px] text-ink-400">{prefix}</span>}
        <input id={id} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className="num w-full min-w-0 bg-transparent text-[14px] text-ink-100 outline-none" />
        {suffix && <span className="ml-1.5 shrink-0 text-[12px] text-ink-400">{suffix}</span>}
      </div>
    </label>
  );
}

function PctSlider({ pct, onChange, label }: { pct: number; onChange: (p: number) => void; label: string }) {
  const v = Math.round(pct);
  return (
    <div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          className="lev flex-1"
          min={0}
          max={100}
          step={1}
          value={v}
          onChange={(ev) => onChange(Number(ev.target.value))}
          aria-label={`Size, percent ${label}`}
          style={{ ["--track" as string]: `linear-gradient(90deg, var(--color-emerald-600) 0 ${v}%, var(--color-ink-700) ${v}% 100%)` }}
        />
        <span className="num w-10 shrink-0 text-right text-[12px] text-ink-100">{v}%</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-ink-400">
        <div className="flex gap-1">
          {[25, 50, 75, 100].map((q) => (
            <button key={q} type="button" onClick={() => onChange(q)} className={cn("num rounded px-1.5 py-0.5 hover:bg-ink-800 hover:text-ink-100", v === q && "bg-ink-800 text-ink-100")}>
              {q}%
            </button>
          ))}
        </div>
        <span>{label}</span>
      </div>
    </div>
  );
}

const FAIL_TEXT: Record<string, (d: string) => string> = {
  cooldown: (d) => `Cooldown active, ${d}`,
  stop: (d) => `Stop-loss ${d}`,
  leverage: (d) => `Leverage ${d} is over your limit`,
  risk: (d) => `Trade risk ${d} is over your limit`,
  daily: (d) => `Over today's loss allowance (${d})`,
  liq: () => "Stop sits too close to liquidation",
  collateral: (d) => `Not enough free collateral (${d})`,
};

const STATUS_ICON = { pass: Check, fail: X, na: Minus, warn: AlertTriangle } as const;

function CheckRow({ c, warn }: { c: RuleCheck; warn?: boolean }) {
  const st = c.status === "pass" && warn ? "warn" : c.status;
  const Icon = STATUS_ICON[st];
  return (
    <li className="flex items-center gap-2 py-[5px] text-[12.5px]">
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
          st === "pass" && "bg-emerald-500/15 text-emerald-glow",
          st === "fail" && "bg-loss/15 text-loss",
          st === "warn" && "bg-warn/15 text-warn",
          st === "na" && "bg-ink-700 text-ink-400",
        )}
      >
        <Icon size={10} strokeWidth={3} />
      </span>
      <span className={cn("text-ink-300", st === "fail" && "text-ink-100")}>{c.label}</span>
      <span className="num ml-auto truncate pl-2 text-right text-ink-400">{c.detail}</span>
    </li>
  );
}

function Meter({ value, max, label, sub }: { value: number; max: number; label: string; sub: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = pct > 100 || value > max ? "bg-loss" : pct >= 80 ? "bg-warn" : "bg-emerald-500";
  return (
    <div>
      <div className="flex justify-between text-[12px]">
        <span className="text-ink-400">{label}</span>
        <span className="num text-ink-100">{sub}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-700">
        <div className={cn("h-full rounded-full transition-[width] duration-300", value > max ? "bg-loss" : color)} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
      </div>
    </div>
  );
}

export function OrderTicket({ market, onPreview }: { market: MarketView; onPreview?: (p: TicketPreview) => void }) {
  const { client, profile, wallet, positions, markets, walletUsdc } = useCluesol();
  const { positionsNotional, unrealizedTotal } = useMemo(() => {
    const byKey = new Map(markets.map((m) => [m.address.toBase58(), m]));
    let n = 0n;
    let u = 0n;
    for (const p of positions) {
      const m = byKey.get(p.market.toBase58());
      if (!m) continue;
      n += notional(p.size, m.price);
      u += unrealized(p, m).net;
    }
    return { positionsNotional: n, unrealizedTotal: u };
  }, [positions, markets]);
  const now = useNow();
  const { state, run, reset } = useTx();

  const [side, setSide] = useState<Side>(Side.Long);
  const [mode, setMode] = useState<Mode>("risk");
  const [risk, setRisk] = useState("");
  const [sizeIn, setSizeIn] = useState("1");
  const [lev, setLev] = useState<number | null>(null); // null = auto (risk mode)
  const [stop, setStop] = useState("");
  const [tp, setTp] = useState("");
  const [slipPct, setSlipPct] = useState("0.5");
  const [recordOnchain, setRecordOnchain] = useState(true);

  const price = market.price;
  const policy = profile?.policy;
  const marketMax = market.params.maxLeverageBps / 10_000;
  const policyMax = policy ? policy.maxLeverageBps / 10_000 : marketMax;

  useEffect(() => {
    if (policy && !risk) setRisk(microToInput(policy.maxLossPerTrade));
  }, [policy, risk]);
  useEffect(() => {
    if (price <= 0n) return;
    const s = side === Side.Long ? (price * 98n) / 100n : (price * 102n) / 100n;
    const t = side === Side.Long ? (price * 104n) / 100n : (price * 96n) / 100n;
    setStop((Number(s / 10_000n) / 100).toFixed(2));
    setTp((Number(t / 10_000n) / 100).toFixed(2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side, market.index]);
  useEffect(() => {
    if (mode === "size" && lev === null) setLev(Math.min(policyMax, 3));
  }, [mode, lev, policyMax]);

  const calc = useMemo(() => {
    if (!policy || !profile || price <= 0n) return null;
    const stopP = parseUsd(stop);
    const tpP = parseUsd(tp);
    let size = 0n;
    let margin = 0n;
    let sizingError: string | null = null;
    const lot = market.params.lotSize > 0n ? market.params.lotSize : 1n;
    if (mode === "risk") {
      try {
        const s = sizeForRisk(market.params, policy, side, price, stopP, parseUsd(risk));
        size = s.size;
        margin = s.margin;
      } catch (e) {
        sizingError = e instanceof RiskError ? RISK_ERROR_MESSAGES[e.code] : String(e);
      }
    } else {
      const sol = Number(sizeIn);
      if (sol > 0 && isFinite(sol)) size = (BigInt(Math.floor(sol * 1e9)) / lot) * lot;
    }
    const n = size > 0n ? notional(size, price) : 0n;
    if (size > 0n && lev && lev > 0) {
      const bps = BigInt(Math.round(lev * 10_000));
      margin = (n * 10_000n + bps - 1n) / bps;
    }
    const order: OrderRequest = { side, size, margin, stopPrice: stopP, takeProfitPrice: tpP };
    const nowB = BigInt(now);
    const quote = size > 0n && margin > 0n ? tryValidateOrder(market.params, policy, profile.state, order, price, nowB) : null;
    const checks = evaluateRules(market.params, policy, profile.state, order, price, nowB, profile.freeCollateral);
    const est = { fee: 0n, liq: 0n, risk: 0n, lev: 0n };
    if (size > 0n && margin > 0n) {
      est.fee = feeOf(n, market.params.takerFeeBps);
      est.lev = (n * 10_000n + margin - 1n) / margin;
      try {
        est.risk = riskAmount(market.params, side, size, price, margin, stopP);
        est.liq = liquidationPrice(side, size, price, margin, feeOf(n, market.params.maintMarginBps));
      } catch {
        /* margin below maintenance */
      }
    }
    const s = rollDay(profile.state, nowB);
    const lost = lossToday(s);
    const dailyLeft = policy.dailyLossLimit > lost + s.openRisk ? policy.dailyLossLimit - lost - s.openRisk : 0n;
    const rr = est.risk > 0n && tpP ? rewardToRisk(market.params, side, size, price, tpP, est.risk) : null;
    const allPass = !!quote?.ok && checks.every((c) => c.status !== "fail");
    return { order, quote, checks, notional: n, est, rr, allPass, sizingError, dailyLeft };
  }, [stop, tp, risk, sizeIn, lev, mode, side, price, policy, profile, market, now]);

  // Live on-chain verification: simulate the program's validate_trade with the exact order.
  const [onchain, setOnchain] = useState<{ key: string; state: "checking" | "ok" | "fail"; msg?: string } | null>(null);
  const orderKey = calc ? `${market.index}:${side}:${calc.order.size}:${calc.order.margin}:${calc.order.stopPrice}:${calc.order.takeProfitPrice}` : "";
  const keyRef = useRef(orderKey);
  keyRef.current = orderKey;
  useEffect(() => {
    if (!client || !calc || calc.order.size === 0n || !calc.allPass) return;
    const key = orderKey;
    setOnchain({ key, state: "checking" });
    const t = setTimeout(async () => {
      try {
        const r = await client.simulateValidateTrade({ marketIndex: market.index, ...calc.order, acceptablePrice: 0n });
        if (keyRef.current !== key) return;
        setOnchain(r.ok ? { key, state: "ok" } : { key, state: "fail", msg: r.error.message });
      } catch (e) {
        if (keyRef.current === key) setOnchain({ key, state: "fail", msg: (e as Error).message });
      }
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, orderKey, calc?.allPass]);

  useEffect(() => {
    onPreview?.({ stop: calc?.order.stopPrice || undefined, tp: calc?.order.takeProfitPrice || undefined, liq: calc?.est.liq || undefined });
  }, [calc, onPreview]);

  const stale = now - market.priceTs > market.maxPriceAgeSecs;

  if (!wallet)
    return (
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <ShieldCheck size={28} className="text-emerald-glow" />
        <div className="mt-3 text-[15px] font-semibold">Connect a wallet to trade</div>
        <p className="mt-1 max-w-[260px] text-[13px] text-ink-400">Your rules are stored on-chain and tied to your wallet.</p>
        <Link href="/connect" className="mt-4">
          <Button>Connect wallet</Button>
        </Link>
      </div>
    );
  if (!profile)
    return (
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <ShieldCheck size={28} className="text-warn" />
        <div className="mt-3 text-[15px] font-semibold">Set your rules before trading</div>
        <p className="mt-1 max-w-[270px] text-[13px] text-ink-400">Cluesol won&apos;t open a position until your risk policy exists on-chain. It takes one transaction.</p>
        <Link href="/policy" className="mt-4">
          <Button>Choose a risk preset</Button>
        </Link>
      </div>
    );

  const e = calc?.est;
  const q = calc?.quote?.ok ? calc.quote.quote : null;
  const riskNum = Number(e?.risk ?? 0n);
  const maxLossNum = Number(policy!.maxLossPerTrade);
  const levX = Number(e?.lev ?? 0n) / 10_000;
  const warnings = {
    risk: riskNum >= 0.8 * maxLossNum,
    lev: levX >= 0.8 * policyMax,
    daily: calc ? Number(e?.risk ?? 0n) >= 0.8 * Number(calc.dailyLeft) : false,
  };
  const fresh = onchain && onchain.key === orderKey ? onchain : null;
  let verdict: Verdict = "rejected";
  if (calc && calc.order.size > 0n && calc.allPass) {
    if (stale || !fresh || fresh.state === "checking") verdict = "pending";
    else if (fresh.state === "fail") verdict = "rejected";
    else verdict = warnings.risk || warnings.lev || warnings.daily ? "warning" : "permitted";
  }
  const firstFail = calc?.checks.find((c) => c.status === "fail");

  const submit = () => {
    if (!client || !calc) return;
    const slipBps = BigInt(Math.round(Number(slipPct) * 100));
    const acceptable = side === Side.Long ? (price * (10_000n + slipBps)) / 10_000n : (price * (10_000n - slipBps)) / 10_000n;
    run(
      calc.allPass ? `Open ${side === Side.Long ? "long" : "short"}` : "Submit to program",
      () => client.openPosition({ marketIndex: market.index, ...calc.order, acceptablePrice: acceptable }, { recordOnchain: !calc.allPass && recordOnchain }),
      (r) => r.signature,
    );
  };

  const levShown = lev ?? (levX || 1);
  const trackPct = Math.min(100, (policyMax / marketMax) * 100);

  // Size slider: risk mode scales the risk budget against your per-trade max;
  // amount mode scales size against free collateral × chosen leverage.
  const maxRiskUsd = Number(policy!.maxLossPerTrade) / 1e6;
  const priceUsd = Number(price) / 1e6;
  const maxSizeSol = priceUsd > 0 ? ((Number(profile.freeCollateral) / 1e6) * levShown) / priceUsd : 0;
  const sizePct =
    mode === "risk"
      ? maxRiskUsd > 0
        ? Math.min(100, (Number(risk || 0) / maxRiskUsd) * 100)
        : 0
      : maxSizeSol > 0
        ? Math.min(100, (Number(sizeIn || 0) / maxSizeSol) * 100)
        : 0;
  const setFromPct = (pct: number) => {
    if (mode === "risk") setRisk(((maxRiskUsd * pct) / 100).toFixed(2));
    else setSizeIn(Math.max(0, (maxSizeSol * pct) / 100 - 0.0005).toFixed(3));
  };
  const equity = profile.freeCollateral + profile.lockedCollateral;
  const accountLev = equity > 0n ? Number(positionsNotional) / Number(equity) : 0;

  return (
    <div className="flex flex-col">
      <div className="space-y-3.5 p-3">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Direction">
          {[Side.Long, Side.Short].map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={side === s}
              onClick={() => setSide(s)}
              className={cn(
                "h-9 rounded-md border text-[13px] font-semibold transition-colors",
                side === s
                  ? s === Side.Long
                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-glow"
                    : "border-loss bg-loss/10 text-loss"
                  : "border-ink-700 text-ink-400 hover:border-ink-600 hover:text-ink-100",
              )}
            >
              {s === Side.Long ? "Buy / Long" : "Sell / Short"}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-[12px]">
          <span className="rounded border border-ink-700 px-2 py-1 text-ink-300">Market order</span>
          <button
            type="button"
            onClick={() => document.getElementById("lev-range")?.focus()}
            className={cn("num rounded border px-2 py-1 font-semibold", levX > policyMax ? "border-loss/60 text-loss" : "border-emerald-500/50 text-emerald-glow")}
            title="Leverage"
          >
            {levX ? levX.toFixed(1) : levShown.toFixed(1)}×
          </button>
        </div>

        <div className="flex items-center gap-4 border-b border-ink-800 text-[12.5px]">
          {(["risk", "size"] as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                if (m === "risk") setLev(null);
              }}
              className={cn("-mb-px border-b-2 pb-2 font-medium", mode === m ? "border-emerald-500 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-100")}
            >
              {m === "risk" ? "Size by risk" : "Size by amount"}
            </button>
          ))}
          <span className="ml-auto pb-2 text-ink-400">
            Avbl <span className="num text-ink-100">{fmtUsd(profile.freeCollateral)}</span>
          </span>
        </div>

        {mode === "risk" ? (
          <NumField id="risk" label="Amount you're willing to lose" hint={`Rule max ${fmtUsd(policy!.maxLossPerTrade)}`} prefix="$" value={risk} onChange={setRisk} />
        ) : (
          <NumField id="size" label="Position size" suffix="SOL" value={sizeIn} onChange={setSizeIn} hint={calc ? `≈ ${fmtUsd(calc.notional)}` : undefined} />
        )}
        <PctSlider
          pct={sizePct}
          onChange={setFromPct}
          label={mode === "risk" ? "of your max loss per trade" : "of buying power at this leverage"}
        />

        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="text-ink-400">Leverage</span>
            <span className="flex items-center gap-2">
              {mode === "risk" && lev !== null && (
                <button className="text-emerald-glow hover:underline" onClick={() => setLev(null)}>
                  Auto
                </button>
              )}
              <span className={cn("num font-semibold", levX > policyMax ? "text-loss" : "text-ink-100")}>
                {mode === "risk" && lev === null ? `Auto ${levX ? levX.toFixed(2) + "×" : ""}` : `${levShown.toFixed(1)}×`}
              </span>
            </span>
          </div>
          <input
            id="lev-range"
            type="range"
            className="lev"
            min={1}
            max={marketMax}
            step={0.5}
            value={Math.min(marketMax, Math.max(1, levShown))}
            onChange={(ev) => setLev(Number(ev.target.value))}
            aria-label="Leverage"
            style={{ ["--track" as string]: `linear-gradient(90deg, var(--color-emerald-600) 0 ${trackPct}%, color-mix(in srgb, var(--color-loss) 45%, transparent) ${trackPct}% 100%)` }}
          />
          <div className="mt-1 flex justify-between text-[11px] text-ink-400">
            <span>1×</span>
            <span className="text-emerald-glow">Your max {policyMax}×</span>
            <span>{marketMax}×</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <NumField id="sl" label="Stop-loss" prefix="$" value={stop} onChange={setStop} hint={policy!.requireStopLoss ? "Required" : "Optional"} />
          <NumField id="tp" label="Take-profit" prefix="$" value={tp} onChange={setTp} hint="Optional" />
        </div>
        {calc?.sizingError && <div className="text-[12px] text-loss">{calc.sizingError}</div>}

        {/* Pre-trade risk assessment */}
        <section
          aria-label="Pre-trade risk assessment"
          className={cn(
            "rounded-md border",
            verdict === "permitted" && "border-emerald-500/40 bg-emerald-500/[0.05]",
            verdict === "warning" && "border-warn/40 bg-warn/[0.05]",
            verdict === "pending" && "border-warn/30 bg-ink-850",
            verdict === "rejected" && "border-loss/45 bg-loss/[0.06]",
          )}
        >
          <div className="flex items-center justify-between border-b border-ink-700/60 px-3 py-2.5">
            <span className="text-[13px] font-semibold text-ink-100">Pre-trade risk check</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[12px] font-bold",
                verdict === "permitted" && "bg-emerald-500/15 text-emerald-glow",
                (verdict === "warning" || verdict === "pending") && "bg-warn/15 text-warn",
                verdict === "rejected" && "bg-loss/15 text-loss",
              )}
              role="status"
            >
              {verdict === "pending" && <Loader2 size={11} className="animate-spin" />}
              {verdict === "permitted" && "Trade permitted"}
              {verdict === "warning" && "Permitted, near limits"}
              {verdict === "pending" && (stale ? "Price stale" : "Checking on-chain")}
              {verdict === "rejected" && "Trade rejected"}
            </span>
          </div>
          <div className="space-y-3 px-3 pt-3">
            <Meter label="Estimated trade risk" value={riskNum} max={maxLossNum} sub={`${fmtUsd(e?.risk ?? 0n)} of ${fmtUsd(policy!.maxLossPerTrade)} max`} />
            <Meter label="Leverage" value={levX} max={policyMax} sub={`${levX ? levX.toFixed(2) : "0"}× of ${policyMax}× max`} />
            <Meter
              label="Daily loss allowance"
              value={riskNum}
              max={Number(calc?.dailyLeft ?? 0n) || 1}
              sub={`${fmtUsd(calc?.dailyLeft ?? 0n)} left today`}
            />
          </div>
          <ul className="mt-2 px-3 pb-2">
            {calc?.checks
              .filter((c) => ["cooldown", "stop", "liq", "collateral"].includes(c.id))
              .map((c) => (
                <CheckRow key={c.id} c={c} />
              ))}
          </ul>
          <div className="border-t border-ink-700/60 px-3 py-2 text-[12px] leading-snug">
            {verdict === "rejected" && (
              <span className="text-loss">
                {firstFail ? `${FAIL_TEXT[firstFail.id]?.(firstFail.detail) ?? firstFail.label}.` : fresh?.state === "fail" ? fresh.msg : "Enter an order to check it."} The program will refuse this order.
              </span>
            )}
            {verdict === "pending" && <span className="text-warn">{stale ? "The on-chain price is stale. The program will reject orders until the price updates." : "Simulating your exact order against the deployed program…"}</span>}
            {(verdict === "permitted" || verdict === "warning") && (
              <span className={verdict === "warning" ? "text-warn" : "text-emerald-glow"}>
                Verified by simulating the Cluesol program with this order.{verdict === "warning" ? " You are within 20% of a limit." : ""}
              </span>
            )}
          </div>
        </section>


        <TxFeedback state={state} onClose={reset} />

        {calc?.allPass ? (
          <button
            disabled={!client || state.kind === "pending" || stale}
            onClick={submit}
            className={cn(
              "h-11 w-full rounded-md text-[14px] font-bold transition-colors disabled:opacity-40",
              side === Side.Long ? "bg-emerald-500 text-[#04120c] hover:bg-emerald-400" : "bg-loss text-white hover:bg-loss/90",
            )}
          >
            Place {side === Side.Long ? "long" : "short"} order · risk {q ? fmtUsd(q.riskAmount) : fmtUsd(e?.risk ?? 0n)}
          </button>
        ) : (
          <div className="space-y-1.5">
            <Button
              size="lg"
              variant="outline"
              className="h-auto min-h-11 w-full border-loss/50 py-2 text-loss hover:bg-loss/10"
              disabled={!client || state.kind === "pending" || !calc || calc.order.size === 0n}
              onClick={submit}
            >
              Submit anyway, let the program decide
            </Button>
            <p className="text-center text-[11.5px] text-ink-400">The program runs the same 8 checks and will refuse this order.</p>
          </div>
        )}

        <dl className="space-y-1.5 text-[12px]">
          {(
            [
              ["Order size", calc && calc.order.size > 0n ? `${fmtSize(calc.order.size)} SOL` : "—", ""],
              ["Order value", calc && calc.notional > 0n ? fmtUsd(calc.notional) : "—", ""],
              ["Margin required", calc && calc.order.margin > 0n ? fmtUsd(calc.order.margin) : "—", ""],
              ["Liquidation price", e?.liq ? fmtPrice(e.liq) : "—", "text-warn"],
              ["Est. open fee", e?.fee ? fmtUsd(e.fee) : "—", ""],
              ["Reward : risk", calc?.rr != null ? `${calc.rr.toFixed(2)} R` : "—", ""],
            ] as const
          ).map(([k, v, tone]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-ink-400">{k}</dt>
              <dd className={cn("num text-ink-100", tone)}>{v}</dd>
            </div>
          ))}
        </dl>

        <details className="rounded-md border border-ink-700/70 px-3 py-2">
          <summary className="cursor-pointer text-[12px] text-ink-300">Order settings</summary>
          <div className="mt-2.5 space-y-3">
            <NumField id="slip" label="Max slippage" suffix="%" value={slipPct} onChange={setSlipPct} />
            <div className="flex items-center justify-between gap-3 text-[12px] text-ink-300">
              <span>Record rejected attempts on-chain (explorer link, costs a small fee)</span>
              <Toggle checked={recordOnchain} onChange={setRecordOnchain} />
            </div>
          </div>
        </details>
        <p className="text-[11px] leading-snug text-ink-400">
          Estimates. Max loss = move to stop + open and close fees + 10 bps slippage allowance. Stops are keeper-executed triggers, not guaranteed fills.
        </p>
      </div>

      <section aria-label="Account overview" className="border-t border-ink-800 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-ink-100">Account overview</h3>
          <Link href="/settings" className="rounded border border-ink-700 px-2 py-0.5 text-[11.5px] text-ink-300 hover:border-ink-600 hover:text-ink-100">
            Deposit
          </Link>
        </div>
        <dl className="space-y-1.5 text-[12px]">
          {(
            [
              ["Equity", fmtUsd(equity), "text-ink-100"],
              ["Available", fmtUsd(profile.freeCollateral), "text-ink-100"],
              ["Margin in use", fmtUsd(profile.lockedCollateral), "text-ink-100"],
              ["Unrealized PnL", fmtSignedUsd(unrealizedTotal), unrealizedTotal > 0n ? "text-emerald-glow" : unrealizedTotal < 0n ? "text-loss" : "text-ink-100"],
              ["Account leverage", `${accountLev.toFixed(2)}×`, "text-ink-100"],
              ["Wallet USDC", fmtUsd(walletUsdc), "text-ink-300"],
            ] as const
          ).map(([k, v, tone]) => (
            <div key={k} className="flex justify-between gap-3">
              <dt className="text-ink-400">{k}</dt>
              <dd className={cn("num", tone)}>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
