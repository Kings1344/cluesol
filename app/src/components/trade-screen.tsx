"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PriceChart } from "@/components/price-chart";
import { OrderTicket, type TicketPreview } from "@/components/order-ticket";
import { PositionsTable } from "@/components/positions-table";
import { RecentTrades } from "@/components/history-table";
import { Empty } from "@/components/ui";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { cn, fmtDuration, fmtLev, fmtPrice, fmtSize } from "@/lib/utils";

function HeaderStat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "bad" | "warn" }) {
  return (
    <div className="min-w-0 border-l border-ink-800 pl-4">
      <div className="text-[11px] text-ink-400">{label}</div>
      <div className={cn("num mt-0.5 truncate text-[12.5px] text-ink-100", tone === "good" && "text-emerald-glow", tone === "bad" && "text-loss", tone === "warn" && "text-warn")}>{value}</div>
    </div>
  );
}

export default function TradeScreen() {
  const { markets, profile, positions, status } = useCluesol();
  const now = useNow();
  const [index, setIndex] = useState<number | null>(null);
  const [tab, setTab] = useState<"positions" | "history">("positions");
  const [preview, setPreview] = useState<TicketPreview>({});
  const onPreview = useCallback(
    (p: TicketPreview) => setPreview((prev) => (prev.stop === p.stop && prev.tp === p.tp && prev.liq === p.liq ? prev : p)),
    [],
  );

  useEffect(() => {
    if (index === null && markets.length) setIndex((markets.find((m) => m.isDemoOracle) ?? markets[0]).index);
  }, [markets, index]);
  const market = markets.find((m) => m.index === index) ?? null;

  if (status === "ok" && !markets.length) return <Empty title="No markets on this network">The program is initialized but has no markets yet.</Empty>;

  const age = market ? now - market.priceTs : 0;
  const stale = market ? age > market.maxPriceAgeSecs : false;
  const cd = profile ? Number(profile.state.cooldownUntil) - now : 0;

  return (
    <div className="grid gap-2 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-2">
        {/* Market bar */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-ink-800 bg-ink-900 px-3 py-2">
          <div className="flex gap-1 rounded-md bg-ink-850 p-0.5">
            {markets.map((m) => (
              <button
                key={m.index}
                onClick={() => setIndex(m.index)}
                aria-pressed={m.index === index}
                className={cn("flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[12.5px] font-semibold", m.index === index ? "bg-ink-700 text-ink-100" : "text-ink-400 hover:text-ink-100")}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-br from-[#9945ff] to-[#14f195] text-[8px] font-bold text-white">S</span>
                {m.symbol}
              </button>
            ))}
          </div>
          {market && (
            <>
              <div>
                <div className={cn("num text-[18px] font-semibold leading-none", stale ? "text-warn" : "text-emerald-glow")}>{fmtPrice(market.price)}</div>
                <div className="mt-1 text-[11px] text-ink-400">{stale ? `Stale, updated ${fmtDuration(age)} ago` : `On-chain price, ${age}s ago`}</div>
              </div>
              <HeaderStat label="Price source" value={market.isDemoOracle ? "Demo operator" : "Pyth via keeper"} tone={market.isDemoOracle ? "warn" : undefined} />
              <HeaderStat label="Market max" value={fmtLev(market.params.maxLeverageBps)} />
              <HeaderStat label="Taker fee" value={`${market.params.takerFeeBps / 100}%`} />
              <HeaderStat label="OI long / short" value={`${fmtSize(market.openInterestLong, 2)} / ${fmtSize(market.openInterestShort, 2)}`} />
              {profile && <HeaderStat label="Cooldown" value={cd > 0 ? fmtDuration(cd) : "None"} tone={cd > 0 ? "bad" : "good"} />}
            </>
          )}
        </div>

        <div className="h-[420px] overflow-hidden rounded-lg border border-ink-800 bg-ink-900 sm:h-[500px]">
          <PriceChart onchainPrice={market?.price} stopPrice={preview.stop} takeProfitPrice={preview.tp} liqPrice={preview.liq} />
        </div>

        <div className="rounded-lg border border-ink-800 bg-ink-900">
          <div className="flex items-center gap-5 border-b border-ink-800 px-3 text-[13px]">
            {(
              [
                ["positions", `Positions (${positions.length})`],
                ["history", "Trade history"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className={cn("-mb-px border-b-2 py-2.5 font-medium", tab === k ? "border-emerald-500 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-100")}>
                {l}
              </button>
            ))}
            <Link href="/analytics" className="ml-auto text-[12px] text-ink-400 hover:text-ink-100">
              Risk dashboard
            </Link>
          </div>
          {tab === "positions" ? <PositionsTable compact /> : <RecentTrades />}
        </div>
      </div>

      <aside className="order-first rounded-lg border border-ink-800 bg-ink-900 xl:order-none xl:sticky xl:top-[56px] xl:max-h-[calc(100vh-64px)] xl:overflow-y-auto">
        {market ? <OrderTicket market={market} onPreview={onPreview} /> : <Empty title="Loading market…" />}
      </aside>
    </div>
  );
}
