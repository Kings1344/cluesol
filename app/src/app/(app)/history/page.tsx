"use client";

import { ExternalLink } from "lucide-react";
import { CLOSE_REASONS } from "@cluesol/sdk";
import { Badge, Card, CardHeader, Empty } from "@/components/ui";
import { useHistory } from "@/hooks/use-history";
import { useCluster } from "@/lib/cluster";
import { cn, fmtDuration, fmtLev, fmtPrice, fmtSignedUsd, fmtSize, fmtUsd } from "@/lib/utils";

const n = (x: any) => BigInt(x?.toString?.() ?? x ?? 0);

function describe(name: string, d: any): { title: string; tone: "good" | "bad" | "warn" | "info" | "neutral"; body: string; pnl?: bigint } {
  switch (name) {
    case "positionOpened":
      return {
        title: `Opened ${d.side === 0 ? "long" : "short"}`,
        tone: "info",
        body: `${fmtSize(n(d.size))} SOL @ ${fmtPrice(n(d.entryPrice))} · stop ${fmtPrice(n(d.stopPrice))} · ${fmtLev(n(d.leverageBps))} · risk ${fmtUsd(n(d.riskAmount))}`,
      };
    case "positionClosed": {
      const pnl = n(d.realizedPnl);
      return {
        title: CLOSE_REASONS[d.reason] ?? "Closed",
        tone: pnl >= 0n ? "good" : "bad",
        body: `${fmtSize(n(d.size))} SOL ${fmtPrice(n(d.entryPrice))} → ${fmtPrice(n(d.exitPrice))} · streak ${d.consecutiveLosses} · today ${fmtSignedUsd(n(d.dailyRealizedPnl))}`,
        pnl,
      };
    }
    case "cooldownActivated":
      return { title: "Cooldown activated", tone: "bad", body: `New risk locked until ${new Date(Number(n(d.cooldownUntil)) * 1000).toLocaleTimeString()}` };
    case "policyUpdated":
      return {
        title: d.appliedImmediately ? "Rules updated" : "Loosening queued",
        tone: d.appliedImmediately ? "neutral" : "warn",
        body: `max loss ${fmtUsd(n(d.policy.maxLossPerTrade))} · ${fmtLev(d.policy.maxLeverageBps)} · daily ${fmtUsd(n(d.policy.dailyLossLimit))} · ${d.policy.maxConsecutiveLosses} losses → ${fmtDuration(d.policy.cooldownSecs)}`,
      };
    case "profileCreated":
      return { title: "Profile created", tone: "good", body: "Trading policy stored on-chain" };
    case "collateralMoved":
      return { title: d.deposit ? "Deposit" : "Withdrawal", tone: "neutral", body: `${fmtUsd(n(d.amount))} · free ${fmtUsd(n(d.freeCollateral))}` };
    case "stopLossUpdated":
      return { title: "Stop tightened", tone: "neutral", body: `${fmtPrice(n(d.oldStop))} → ${fmtPrice(n(d.newStop))}` };
    default:
      return { title: name, tone: "neutral", body: "" };
  }
}

export default function HistoryPage() {
  const { events, loading, error } = useHistory();
  const { cluster } = useCluster();
  const closed = events.filter((e) => e.name === "positionClosed");
  const wins = closed.filter((e) => n(e.data.realizedPnl) >= 0n).length;

  return (
    <Card>
      <CardHeader
        title="Trade history"
        subtitle="Decoded from Cluesol program events in your transactions"
        right={closed.length ? <span className="text-xs text-ink-400">{closed.length} closed · {wins} wins</span> : null}
      />
      {error && <div className="px-4 py-3 text-xs text-loss">{error}</div>}
      {!events.length ? (
        <Empty title={loading ? "Loading…" : "No activity yet"}>Opened and closed positions, cooldowns and rule changes will appear here.</Empty>
      ) : (
        <ul>
          {events.map((e, i) => {
            const d = describe(e.name, e.data);
            return (
              <li key={`${e.signature}-${i}`} className="flex items-start gap-3 border-b border-ink-800 px-4 py-3 last:border-0">
                <Badge tone={d.tone} className="mt-0.5 w-28 justify-center">
                  {d.title}
                </Badge>
                <div className="min-w-0 flex-1">
                  <div className="num truncate text-xs text-ink-300">{d.body}</div>
                  <div className="mt-0.5 text-[11px] text-ink-400">{e.blockTime ? new Date(e.blockTime * 1000).toLocaleString() : `slot ${e.slot}`}</div>
                </div>
                {d.pnl !== undefined && <div className={cn("num text-sm font-semibold", d.pnl >= 0n ? "text-emerald-glow" : "text-loss")}>{fmtSignedUsd(d.pnl)}</div>}
                <a href={cluster.explorer(`tx/${e.signature}`)} target="_blank" rel="noreferrer" className="text-ink-400 hover:text-ink-100" aria-label="View transaction">
                  <ExternalLink size={13} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
