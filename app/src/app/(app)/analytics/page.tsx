"use client";

import { cooldownRemaining, lossToday, rollDay } from "@cluesol/risk";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Badge, Card, CardHeader, Empty, Meter, Stat } from "@/components/ui";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { useHistory } from "@/hooks/use-history";
import { cn, fmtDuration, fmtLev, fmtSignedUsd, fmtUsd } from "@/lib/utils";

function Gauge({ pct, label, sub }: { pct: number; label: string; sub: string }) {
  const p = Math.max(0, Math.min(100, pct));
  const r = 52;
  const c = Math.PI * r;
  const color = p >= 100 ? "#f2555a" : p >= 70 ? "#f0b429" : "#10b981";
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 70" className="w-44">
        <path d="M8 62 A52 52 0 0 1 112 62" fill="none" stroke="#1d2423" strokeWidth="10" strokeLinecap="round" />
        {p > 0 && <path d="M8 62 A52 52 0 0 1 112 62" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} />}
        <text x="60" y="58" textAnchor="middle" className="num" fill="#dfe7e4" fontSize="18" fontWeight="600">
          {Math.round(p)}%
        </text>
      </svg>
      <div className="mt-1 text-sm font-medium text-ink-100">{label}</div>
      <div className="text-xs text-ink-400">{sub}</div>
    </div>
  );
}

function PnlBars({ values }: { values: bigint[] }) {
  if (!values.length) return <Empty title="No closed trades yet" />;
  const max = values.reduce((a, v) => (v < 0n ? -v : v) > a ? (v < 0n ? -v : v) : a, 1n);
  return (
    <div className="flex h-40 items-center gap-1 px-4">
      {values.map((v, i) => {
        const h = (Number(v < 0n ? -v : v) / Number(max)) * 50;
        return (
          <div key={i} className="relative flex h-full flex-1 flex-col justify-center" title={fmtSignedUsd(v)}>
            <div className="absolute left-0 right-0 top-1/2 h-px bg-ink-700" />
            <div className={cn("mx-auto w-full max-w-6 rounded-sm", v >= 0n ? "bg-emerald-500" : "bg-loss")} style={{ height: `${h}%`, transform: v >= 0n ? `translateY(-${h / 2}%)` : `translateY(${h / 2}%)`, marginTop: 0 }} />
          </div>
        );
      })}
    </div>
  );
}

export default function AnalyticsPage() {
  const { profile } = useCluesol();
  const { events } = useHistory();
  const now = useNow();
  if (!profile)
    return (
      <Card>
        <Empty title="No risk profile">
          <Link href="/policy" className="text-emerald-glow">Create your rules</Link> to see risk analytics.
        </Empty>
      </Card>
    );

  const p = profile.policy;
  const s = rollDay(profile.state, BigInt(now));
  const lost = lossToday(s);
  const used = lost + s.openRisk;
  const cd = Number(cooldownRemaining(s, BigInt(now)));
  const closed = events.filter((e) => e.name === "positionClosed").reverse();
  const pnls = closed.map((e) => BigInt(e.data.realizedPnl.toString()));
  const opened = events.filter((e) => e.name === "positionOpened");
  const levs = opened.map((e) => Number(e.data.leverageBps.toString()));
  const maxUsedLev = levs.length ? Math.max(...levs) : 0;
  const winRate = profile.totalTrades ? (profile.totalWins / profile.totalTrades) * 100 : 0;

  return (
    <div className="space-y-4">
      <Card className="grid gap-6 p-6 sm:grid-cols-3">
        <Gauge pct={p.dailyLossLimit ? (Number(used) / Number(p.dailyLossLimit)) * 100 : 0} label="Daily loss allowance used" sub={`${fmtUsd(used)} of ${fmtUsd(p.dailyLossLimit)} · ${fmtUsd(p.dailyLossLimit > used ? p.dailyLossLimit - used : 0n)} left`} />
        <Gauge pct={(s.consecutiveLosses / p.maxConsecutiveLosses) * 100} label="Loss streak" sub={cd > 0 ? "Limit hit — streak resets when the cooldown starts" : `${s.consecutiveLosses} of ${p.maxConsecutiveLosses} before a ${fmtDuration(p.cooldownSecs)} cooldown`} />
        <div className="flex flex-col items-center justify-center text-center">
          <div className={cn("num text-3xl font-semibold", cd > 0 ? "text-loss" : "text-emerald-glow")}>{cd > 0 ? fmtDuration(cd) : "Ready"}</div>
          <div className="mt-2 text-sm font-medium text-ink-100">Cooldown timer</div>
          <div className="text-xs text-ink-400">{cd > 0 ? "New risk is blocked on-chain. Closing and withdrawing still work." : "You can open new risk if every other rule passes."}</div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Realized PnL per trade" subtitle="Most recent 100 events" />
          <PnlBars values={pnls} />
        </Card>
        <Card>
          <CardHeader title="Policy compliance" right={<Badge tone="good">Enforced</Badge>} />
          <div className="space-y-3 p-4 text-sm">
            <div className="flex items-start gap-2 text-ink-300">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-glow" />
              Every executed trade passed every rule — the program can&apos;t open one that doesn&apos;t. Rejected attempts revert, so they never become positions.
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-ink-400">Highest leverage used</span>
                <span className="num text-ink-300">
                  {fmtLev(maxUsedLev)} / {fmtLev(p.maxLeverageBps)}
                </span>
              </div>
              <Meter className="mt-1.5" value={maxUsedLev} max={p.maxLeverageBps} invert />
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-ink-400">Open risk vs per-trade limit</span>
                <span className="num text-ink-300">
                  {fmtUsd(s.openRisk)} / {fmtUsd(p.maxLossPerTrade)}
                </span>
              </div>
              <Meter className="mt-1.5" value={Number(s.openRisk)} max={Number(p.maxLossPerTrade)} />
            </div>
          </div>
        </Card>
      </div>

      <Card className="grid grid-cols-2 gap-4 p-4 md:grid-cols-6">
        <Stat label="Trades" value={profile.totalTrades} />
        <Stat label="Win rate" value={`${winRate.toFixed(0)}%`} />
        <Stat label="Realized PnL" value={fmtSignedUsd(profile.totalRealizedPnl)} tone={profile.totalRealizedPnl >= 0n ? "good" : "bad"} />
        <Stat label="Today" value={fmtSignedUsd(s.dailyRealizedPnl)} tone={s.dailyRealizedPnl >= 0n ? "good" : "bad"} />
        <Stat label="Cooldowns triggered" value={profile.cooldownsTriggered} />
        <Stat label="Max leverage" value={fmtLev(p.maxLeverageBps)} />
      </Card>
    </div>
  );
}
