"use client";

import { cooldownRemaining, lossToday, rollDay } from "@cluesol/risk";
import { Card, CardHeader, Meter, Stat } from "@/components/ui";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { cn, fmtDuration, fmtLev, fmtUsd } from "@/lib/utils";

/** Compact "how much risk is left" card used on the terminal. */
export function RiskPanel() {
  const { profile } = useCluesol();
  const now = useNow();
  if (!profile) return null;
  const p = profile.policy;
  const s = rollDay(profile.state, BigInt(now));
  const lost = lossToday(s);
  const remaining = p.dailyLossLimit > lost + s.openRisk ? p.dailyLossLimit - lost - s.openRisk : 0n;
  const cd = Number(cooldownRemaining(s, BigInt(now)));
  return (
    <Card>
      <CardHeader title="Risk remaining today" subtitle="Read from your on-chain profile" />
      <div className="space-y-4 p-4">
        <div>
          <div className="flex justify-between text-xs">
            <span className="text-ink-400">Daily allowance used</span>
            <span className="num text-ink-300">
              {fmtUsd(lost + s.openRisk)} / {fmtUsd(p.dailyLossLimit)}
            </span>
          </div>
          <Meter className="mt-1.5" value={Number(lost + s.openRisk)} max={Number(p.dailyLossLimit)} />
          <div className="mt-1 flex justify-between text-[11px] text-ink-400">
            <span>realized {fmtUsd(lost)} · open risk {fmtUsd(s.openRisk)}</span>
            <span className="text-ink-300">{fmtUsd(remaining)} left</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Loss streak" value={`${s.consecutiveLosses}/${p.maxConsecutiveLosses}`} tone={s.consecutiveLosses + 1 >= p.maxConsecutiveLosses && s.consecutiveLosses > 0 ? "warn" : undefined} />
          <Stat label="Max lev." value={fmtLev(p.maxLeverageBps)} />
          <Stat label="Cooldown" value={cd > 0 ? fmtDuration(cd) : "None"} tone={cd > 0 ? "bad" : "good"} />
        </div>
        <div className="flex gap-1">
          {Array.from({ length: p.maxConsecutiveLosses }).map((_, i) => (
            <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < s.consecutiveLosses ? "bg-loss" : "bg-ink-700")} />
          ))}
        </div>
      </div>
    </Card>
  );
}
