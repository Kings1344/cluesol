"use client";

import { useState } from "react";
import { pricePnl, settle, Side } from "@cluesol/risk";
import type { MarketView, PositionView } from "@cluesol/sdk";
import { Badge, Button, Empty, Input } from "@/components/ui";
import { TxFeedback } from "@/components/tx-feedback";
import { useCluesol } from "@/hooks/use-cluesol";
import { useTx } from "@/hooks/use-tx";
import { cn, fmtLev, fmtPrice, fmtSignedUsd, fmtSize, fmtUsd, parseUsd } from "@/lib/utils";

export function unrealized(p: PositionView, m?: MarketView) {
  if (!m) return { pnl: 0n, net: 0n };
  const pnl = pricePnl(p.side, p.size, p.entryPrice, m.price);
  const { realizedPnl } = settle(m.params, p.side, p.size, p.entryPrice, m.price, p.margin, p.openFee);
  return { pnl, net: realizedPnl };
}

export function PositionsTable({ compact }: { compact?: boolean }) {
  const { positions, markets, client } = useCluesol();
  const { state, run, reset } = useTx();
  const [editing, setEditing] = useState<string | null>(null);
  const [newStop, setNewStop] = useState("");
  const byKey = new Map(markets.map((m) => [m.address.toBase58(), m]));

  if (!positions.length) return <Empty title="No open positions">Positions opened through Cluesol appear here with their stop, liquidation and live PnL.</Empty>;

  return (
    <div>
      <div className="px-3 pt-3">
        <TxFeedback state={state} onClose={reset} />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-xs">
          <thead className="text-[11px] uppercase tracking-wider text-ink-400">
            <tr className="border-b border-ink-700/70">
              {["Market", "Size", "Entry", "Mark", "Liq.", "Stop", "Target", "Lev.", "Margin", "uPnL (net of fees)", ""].map((h) => (
                <th key={h} className="px-3 py-2 text-left font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {positions.map((p) => {
              const m = byKey.get(p.market.toBase58());
              const { net } = unrealized(p, m);
              const key = p.address.toBase58();
              return (
                <tr key={key} className="border-b border-ink-800 last:border-0">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Badge tone={p.side === Side.Long ? "good" : "bad"}>{p.side === Side.Long ? "Long" : "Short"}</Badge>
                      <span className="font-medium text-ink-100">{m?.symbol ?? "?"}</span>
                    </div>
                  </td>
                  <td className="num px-3 text-ink-300">{fmtSize(p.size)}</td>
                  <td className="num px-3 text-ink-300">{fmtPrice(p.entryPrice)}</td>
                  <td className="num px-3 text-ink-100">{m ? fmtPrice(m.price) : "—"}</td>
                  <td className="num px-3 text-warn">{fmtPrice(p.liqPrice)}</td>
                  <td className="num px-3 text-loss">
                    {editing === key ? (
                      <div className="flex items-center gap-1">
                        <Input className="h-7 w-24" value={newStop} onChange={(e) => setNewStop(e.target.value)} />
                        <Button
                          size="sm"
                          onClick={() => {
                            if (client) run("Tighten stop-loss", () => client.updateStopLoss(p, parseUsd(newStop)));
                            setEditing(null);
                          }}
                        >
                          Set
                        </Button>
                      </div>
                    ) : (
                      <button className="underline decoration-dotted underline-offset-2" title="Tighten stop" onClick={() => (setEditing(key), setNewStop((Number(p.stopPrice) / 1e6).toFixed(2)))}>
                        {p.stopPrice ? fmtPrice(p.stopPrice) : "none"}
                      </button>
                    )}
                  </td>
                  <td className="num px-3 text-emerald-glow">{p.takeProfitPrice ? fmtPrice(p.takeProfitPrice) : "—"}</td>
                  <td className="num px-3 text-ink-300">{fmtLev(p.leverageBps)}</td>
                  <td className="num px-3 text-ink-300">{fmtUsd(p.margin)}</td>
                  <td className={cn("num px-3 font-semibold", net >= 0n ? "text-emerald-glow" : "text-loss")}>
                    {fmtSignedUsd(net)}
                    {!compact && <div className="text-[10px] font-normal text-ink-400">risk {fmtUsd(p.riskAmount)}</div>}
                  </td>
                  <td className="px-3 text-right">
                    <Button size="sm" variant="secondary" disabled={!client || state.kind === "pending"} onClick={() => client && run("Close position", () => client.closePosition(p))}>
                      Close
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-3 py-2 text-[11px] text-ink-400">Stops can only be tightened. Closing is always allowed, including during cooldown. Keepers execute stops at the on-chain price.</p>
    </div>
  );
}
