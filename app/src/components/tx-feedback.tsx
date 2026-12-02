"use client";

import { CheckCircle2, ExternalLink, Loader2, ShieldAlert, X } from "lucide-react";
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
      <div className="flex items-center gap-2 rounded-md border border-warn/30 bg-warn/8 px-3 py-2.5 text-[13px] text-warn" role="status">
        <Loader2 size={14} className="animate-spin" /> {state.label}: approve in your wallet, then wait for confirmation
      </div>
    );

  if (state.kind === "success")
    return (
      <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/8 px-3 py-2.5 text-[13px] text-emerald-glow" role="status">
        <CheckCircle2 size={14} /> {state.label} confirmed on-chain
        {state.signature && (
          <a className="ml-auto inline-flex items-center gap-1 text-[12px] hover:underline" href={cluster.explorer(`tx/${state.signature}`)} target="_blank" rel="noreferrer">
            View transaction <ExternalLink size={11} />
          </a>
        )}
        {onClose && (
          <button onClick={onClose} className={cn("text-ink-400 hover:text-ink-100", !state.signature && "ml-auto")} aria-label="Dismiss">
            <X size={14} />
          </button>
        )}
      </div>
    );

  const e = state.error;
  const programLogs = e.logs.filter((l) => l.startsWith("Program log:"));
  return (
    <div className={cn("overflow-hidden rounded-md border", e.isRuleViolation ? "border-loss/50 bg-loss/[0.07]" : "border-warn/40 bg-warn/[0.07]")} role="alert">
      <div className="flex items-start gap-3 px-3.5 py-3">
        <ShieldAlert size={18} className={e.isRuleViolation ? "mt-0.5 shrink-0 text-loss" : "mt-0.5 shrink-0 text-warn"} />
        <div className="min-w-0 flex-1">
          <div className={cn("text-[13px] font-bold", e.isRuleViolation ? "text-loss" : "text-warn")}>{e.isRuleViolation ? "Trade rejected by the Cluesol program" : `${state.label} failed`}</div>
          <div className="mt-0.5 text-[14px] text-ink-100">{e.message}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-400">
            {e.name !== "Unknown" && (
              <span className="num">
                Error {e.code} {e.name}
              </span>
            )}
            {e.signature && (
              <a className="inline-flex items-center gap-1 text-ink-300 hover:text-ink-100" href={cluster.explorer(`tx/${e.signature}`)} target="_blank" rel="noreferrer">
                Failed transaction on-chain <ExternalLink size={10} />
              </a>
            )}
            {programLogs.length > 0 && (
              <button className="text-ink-300 underline-offset-2 hover:underline" onClick={() => setShowLogs((v) => !v)}>
                {showLogs ? "Hide" : "Show"} program logs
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
      {showLogs && <pre className="num max-h-48 overflow-auto border-t border-ink-700 bg-ink-950/70 px-3.5 py-2 text-[11px] leading-5 text-ink-300">{programLogs.join("\n")}</pre>}
    </div>
  );
}
