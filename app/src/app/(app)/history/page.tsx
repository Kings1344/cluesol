"use client";

import { HistoryExplorer } from "@/components/history-table";

export default function HistoryPage() {
  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-[18px] font-semibold text-ink-100">Trade history</h1>
        <p className="mt-0.5 text-[12.5px] text-ink-400">Every open, close, refused order, cooldown and rule change, read from the chain.</p>
      </div>
      <HistoryExplorer />
    </div>
  );
}
