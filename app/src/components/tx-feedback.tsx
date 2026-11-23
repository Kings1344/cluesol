"use client";

import { ExternalLink, Loader2, ShieldAlert, CheckCircle2, X } from "lucide-react";
import { useState } from "react";
import type { TxState } from "@/hooks/use-tx";
import { useCluster } from "@/lib/cluster";
import { cn } from "@/lib/utils";

export function TxFeedback({ state, onClose }: { state: TxState; onClose?: () => void }) {
  const { cluster } = useCluster();
  const [showLogs, setShowLogs] = useState(false);
  if (state.kind === "idle") return null;

  if (state.kind === "pending")
    return (
      <div className="flex items-center gap-2 rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm text-ink-300">
        <Loader2 size={15} className="animate-spin" /> {state.label}… approve in your wallet
      </div>
    );

  if (state.kind === "success")
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-3 py-2.5 text-sm text-emerald-glow">
        <CheckCircle2 size={15} /> {state.label} confirmed
        {state.signature && (
          <a className="ml-auto inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline" href={cluster.explorer(`tx/${state.signature}`)} target="_blank" rel="noreferrer">
            Explorer <ExternalLink size={11} />
          </a>
        )}
        {onClose && (
          <button onClick={onClose} className="text-ink-400 hover:text-ink-100" aria-label="Dismiss">
            <X size={14} />
          </button>
        )}
      </div>
    );

  const e = state.error;
  const programLogs = e.logs.filter((l) => l.startsWith("Program log:"));
  return (
    <div className={cn("overflow-hidden rounded-lg border", e.isRuleViolation ? "border-loss/50 bg-loss/8" : "border-warn/40 bg-warn/8")}>
      <div className="flex items-start gap-3 px-4 py-3">
        <ShieldAlert size={20} className={e.isRuleViolation ? "mt-0.5 text-loss" : "mt-0.5 text-warn"} />
        <div className="min-w-0 flex-1">
          {e.isRuleViolation && <div className="text-[13px] font-bold uppercase tracking-[0.14em] text-loss">Trade rejected</div>}
          <div className={cn("text-sm font-medium", e.isRuleViolation ? "mt-0.5 text-ink-100" : "text-warn")}>{e.message}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-400">
            {e.name !== "Unknown" && (
              <span className="num">
                {e.name} · {e.code}
              </span>
            )}
            {e.logs.length > 0 && <span>Rejected by the Cluesol program</span>}
            {e.signature && (
              <a className="inline-flex items-center gap-1 text-ink-300 hover:text-ink-100" href={cluster.explorer(`tx/${e.signature}`)} target="_blank" rel="noreferrer">
                failed tx on-chain <ExternalLink size={10} />
              </a>
            )}
            {programLogs.length > 0 && (
              <button className="text-ink-300 underline-offset-2 hover:underline" onClick={() => setShowLogs((v) => !v)}>
                {showLogs ? "hide" : "show"} program logs
              </button>
            )}
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-ink-400 hover:text-ink-100" aria-label="Dismiss">
            <X size={14} />
          </button>
        )}
      </div>
      {showLogs && <pre className="num max-h-48 overflow-auto border-t border-ink-700 bg-ink-950/60 px-4 py-2 text-[11px] leading-5 text-ink-300">{programLogs.join("\n")}</pre>}
    </div>
  );
}
