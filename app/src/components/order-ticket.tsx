"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Minus, X } from "lucide-react";
import {
  fee as feeOf,
  liquidationPrice,
  notional,
  riskAmount,
  rewardToRisk,
  Side,
  sizeForRisk,
  tryValidateOrder,
  RiskError,
  RISK_ERROR_MESSAGES,
  type OrderRequest,
} from "@cluesol/risk";
import type { MarketView } from "@cluesol/sdk";
import { Badge, Button, Card, Field, Input, Segmented, Toggle } from "@/components/ui";
import { TxFeedback } from "@/components/tx-feedback";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { useTx } from "@/hooks/use-tx";
import { evaluateRules } from "@/lib/rules";
import { cn, fmtLev, fmtPrice, fmtSize, fmtUsd, microToInput, parseUsd } from "@/lib/utils";

export interface TicketPreview {
  stop?: bigint;
  tp?: bigint;
  liq?: bigint;
}

export function OrderTicket({ market, onPreview }: { market: MarketView; onPreview?: (p: TicketPreview) => void }) {
  const { client, profile, wallet } = useCluesol();
  const now = useNow();
  const { state, run, reset } = useTx();

  const [side, setSide] = useState<Side>(Side.Long);
  const [risk, setRisk] = useState("");
  const [stop, setStop] = useState("");
  const [tp, setTp] = useState("");
  const [slipPct, setSlipPct] = useState("0.5");
  const [levOverride, setLevOverride] = useState("");
  const [recordOnchain, setRecordOnchain] = useState(true);

  const price = market.price;
  const policy = profile?.policy;

  // Sensible defaults: risk = policy max, stop 2% away, target 2R.
  useEffect(() => {
    if (policy && !risk) setRisk(microToInput(policy.maxLossPerTrade));
  }, [policy, risk]);
  useEffect(() => {
    if (price <= 0n) return;
    const s = side === Side.Long ? (price * 98n) / 100n : (price * 102n) / 100n;
    const t = side === Side.Long ? (price * 104n) / 100n : (price * 96n) / 100n;
    setStop((Number(s / 10_000n) / 100).toFixed(2));
    setTp((Number(t / 10_000n) / 100).toFixed(2));
    // only when side or market changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side, market.index]);

  const calc = useMemo(() => {
    const stopP = parseUsd(stop);
    const tpP = parseUsd(tp);
    const budget = parseUsd(risk);
    if (!policy || price <= 0n) return null;
    let size = 0n;
    let margin = 0n;
    let sizingError: string | null = null;
    try {
      const s = sizeForRisk(market.params, policy, side, price, stopP, budget);
      size = s.size;
      margin = s.margin;
    } catch (e) {
      sizingError = e instanceof RiskError ? RISK_ERROR_MESSAGES[e.code] : String(e);
    }
    const lev = Number(levOverride);
    if (size > 0n && lev > 0) {
      const n = notional(size, price);
      const bps = BigInt(Math.round(lev * 10_000));
      margin = (n * 10_000n + bps - 1n) / bps;
    }
    const order: OrderRequest = { side, size, margin, stopPrice: stopP, takeProfitPrice: tpP };
    const nowB = BigInt(now);
    const quote = size > 0n ? tryValidateOrder(market.params, policy, profile!.state, order, price, nowB) : null;
    const checks = evaluateRules(market.params, policy, profile!.state, order, price, nowB, profile!.freeCollateral);
    const n = size > 0n ? notional(size, price) : 0n;
    // Estimates are shown even when a rule fails, so the trader sees why.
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
    const rr = est.risk > 0n && tpP ? rewardToRisk(market.params, side, size, price, tpP, est.risk) : null;
    const allPass = !!quote?.ok && checks.every((c) => c.status !== "fail");
    return { order, quote, checks, notional: n, est, rr, allPass, sizingError };
  }, [stop, tp, risk, levOverride, side, price, policy, profile, market, now]);

  useEffect(() => {
    onPreview?.({
      stop: calc?.order.stopPrice || undefined,
      tp: calc?.order.takeProfitPrice || undefined,
      liq: calc?.est.liq || undefined,
    });
  }, [calc, onPreview]);

  const stale = now - market.priceTs > market.maxPriceAgeSecs;

  if (!wallet)
    return (
      <Card className="p-5 text-sm text-ink-400">
        Connect your wallet to trade. <Link className="text-emerald-glow" href="/connect">Connect →</Link>
      </Card>
    );
  if (!profile)
    return (
      <Card className="p-5">
        <div className="text-sm font-semibold text-ink-100">Rules first.</div>
        <p className="mt-1 text-sm text-ink-400">Cluesol won&apos;t open a position until your risk policy exists on-chain.</p>
        <Link href="/policy">
          <Button className="mt-4 w-full">Set your trading rules</Button>
        </Link>
      </Card>
    );

  const submit = () => {
    if (!client || !calc) return;
    const slipBps = BigInt(Math.round(Number(slipPct) * 100));
    const acceptable = side === Side.Long ? (price * (10_000n + slipBps)) / 10_000n : (price * (10_000n - slipBps)) / 10_000n;
    run(
      calc.allPass ? `Open ${side === Side.Long ? "long" : "short"}` : "Submit to program",
      () =>
        client.openPosition(
          { marketIndex: market.index, ...calc.order, acceptablePrice: acceptable },
          { recordOnchain: !calc.allPass && recordOnchain },
        ),
      (r) => r.signature,
    );
  };

  const q = calc?.quote?.ok ? calc.quote.quote : null;
  const e = calc?.est;

  return (
    <Card className="flex flex-col">
      <div className="space-y-4 p-4">
        <Segmented
          value={side}
          onChange={setSide}
          options={[
            { value: Side.Long, label: "Long", tone: "good" },
            { value: Side.Short, label: "Short", tone: "bad" },
          ]}
        />
        <div className="flex items-center justify-between text-xs">
          <span className="text-ink-400">Execution</span>
          <span className="text-ink-300">
            Market at on-chain price <span className="num text-ink-100">{fmtPrice(price)}</span>
          </span>
        </div>
        {stale && (
          <div className="flex items-center gap-2 rounded-md bg-warn/10 px-2.5 py-1.5 text-xs text-warn">
            <AlertTriangle size={13} /> Price is stale — the keeper may be offline; the program will reject orders.
          </div>
        )}
        <Field label="Amount you're willing to lose" hint={`max ${fmtUsd(profile.policy.maxLossPerTrade)}`}>
          <Input prefix="$" inputMode="decimal" value={risk} onChange={(e) => setRisk(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stop-loss">
            <Input prefix="$" inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} />
          </Field>
          <Field label="Take-profit" hint="optional">
            <Input prefix="$" inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} />
          </Field>
        </div>

        <div className="rounded-lg border border-ink-700 bg-ink-850">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 p-3 text-xs">
            <Row k="Position size" v={calc && calc.order.size > 0n ? `${fmtSize(calc.order.size)} SOL` : "—"} />
            <Row k="Notional" v={calc && calc.notional > 0n ? fmtUsd(calc.notional) : "—"} />
            <Row k="Required margin" v={calc && calc.order.margin > 0n ? fmtUsd(calc.order.margin) : "—"} />
            <Row k="Effective leverage" v={e && e.lev ? fmtLev(e.lev) : "—"} strong />
            <Row k="Est. liquidation" v={e && e.liq ? fmtPrice(e.liq) : "—"} />
            <Row k="Est. open fee" v={e && e.fee ? fmtUsd(e.fee) : "—"} />
            <Row k="Est. max loss" v={e && e.risk ? fmtUsd(e.risk) : "—"} strong />
            <Row k="Reward : risk" v={calc?.rr != null ? `${calc.rr.toFixed(2)} R` : "—"} />
          </div>
          <div className="border-t border-ink-700 px-3 py-2 text-[11px] leading-snug text-ink-400">
            Estimates. Max loss = price move to stop + open/close fees (5 bps each) + 10 bps slippage allowance. A stop is a keeper-executed trigger, not a guaranteed
            fill — gaps and oracle delays can lose more.
          </div>
        </div>
        {calc?.sizingError && <div className="text-xs text-loss">{calc.sizingError}</div>}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-300">Risk validation</span>
            {calc && (calc.allPass ? <Badge tone="good">All rules pass</Badge> : <Badge tone="bad">Violates policy</Badge>)}
          </div>
          <ul className="space-y-1">
            {calc?.checks.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-xs">
                <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full", c.status === "pass" && "bg-emerald-500/15 text-emerald-glow", c.status === "fail" && "bg-loss/15 text-loss", c.status === "na" && "bg-ink-700 text-ink-400")}>
                  {c.status === "pass" ? <Check size={10} strokeWidth={3} /> : c.status === "fail" ? <X size={10} strokeWidth={3} /> : <Minus size={10} />}
                </span>
                <span className={cn("text-ink-300", c.status === "fail" && "text-ink-100")}>{c.label}</span>
                <span className="num ml-auto truncate text-ink-400">{c.detail}</span>
              </li>
            ))}
          </ul>
        </div>

        <details className="group rounded-lg border border-ink-700 px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-ink-300">Advanced</summary>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Max slippage">
              <Input inputMode="decimal" value={slipPct} onChange={(e) => setSlipPct(e.target.value)} suffix="%" />
            </Field>
            <Field label="Force leverage" hint="testing">
              <Input inputMode="decimal" placeholder="auto" value={levOverride} onChange={(e) => setLevOverride(e.target.value)} suffix="x" />
            </Field>
            <div className="col-span-2 flex items-center justify-between text-xs text-ink-300">
              <span>Record rejected attempts on-chain (explorer link)</span>
              <Toggle checked={recordOnchain} onChange={setRecordOnchain} />
            </div>
          </div>
        </details>

        <TxFeedback state={state} onClose={reset} />

        {calc?.allPass ? (
          <Button size="lg" className="w-full" disabled={!client || state.kind === "pending" || stale} onClick={submit}>
            Open {side === Side.Long ? "Long" : "Short"} · risk {q ? fmtUsd(q.riskAmount) : ""}
          </Button>
        ) : (
          <div className="space-y-2">
            <Button size="lg" variant="outline" className="w-full border-loss/50 text-loss hover:bg-loss/10" disabled={!client || state.kind === "pending" || !calc || calc.order.size === 0n} onClick={submit}>
              Submit anyway — let the program decide
            </Button>
            <p className="text-center text-[11px] text-ink-400">The checklist is a preview. The Cluesol program re-checks every rule and will reject this.</p>
          </div>
        )}
      </div>
    </Card>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <>
      <span className="text-ink-400">{k}</span>
      <span className={cn("num text-right text-ink-300", strong && "font-semibold text-ink-100")}>{v}</span>
    </>
  );
}
