import type { Policy } from "@cluesol/risk";
import { fmtDuration, fmtLev, fmtUsd } from "@/lib/utils";

function PolicyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-ink-800 py-2 text-sm last:border-0">
      <span className="text-ink-400">{label}</span>
      <span className="num text-ink-100">{value}</span>
    </div>
  );
}

export function PolicySummary({ p }: { p: Policy }) {
  return (
    <div>
      <PolicyRow label="Max loss per trade" value={fmtUsd(p.maxLossPerTrade)} />
      <PolicyRow label="Max leverage" value={fmtLev(p.maxLeverageBps)} />
      <PolicyRow label="Daily loss limit" value={fmtUsd(p.dailyLossLimit)} />
      <PolicyRow label="Max consecutive losses" value={String(p.maxConsecutiveLosses)} />
      <PolicyRow label="Cooldown" value={fmtDuration(p.cooldownSecs)} />
      <PolicyRow label="Stop-loss required" value={p.requireStopLoss ? "Yes" : "No"} />
      <PolicyRow label="Min stop ↔ liquidation gap" value={`${p.minLiqBufferBps / 100}% of entry`} />
    </div>
  );
}

