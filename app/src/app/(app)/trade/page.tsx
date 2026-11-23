"use client";

import { useCallback, useEffect, useState } from "react";
import { PriceChart } from "@/components/price-chart";
import { OrderTicket, type TicketPreview } from "@/components/order-ticket";
import { RiskPanel } from "@/components/risk-panel";
import { PositionsTable } from "@/components/positions-table";
import { Badge, Card, CardHeader, Empty, Stat } from "@/components/ui";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { cn, fmtLev, fmtPrice, fmtUsd } from "@/lib/utils";

export default function TradePage() {
  const { markets, profile, positions, status } = useCluesol();
  const now = useNow();
  const [index, setIndex] = useState<number | null>(null);
  const [preview, setPreview] = useState<TicketPreview>({});
  const onPreview = useCallback(
    (p: TicketPreview) => setPreview((prev) => (prev.stop === p.stop && prev.tp === p.tp && prev.liq === p.liq ? prev : p)),
    [],
  );

  useEffect(() => {
    if (index === null && markets.length) setIndex(markets[0].index);
  }, [markets, index]);
  const market = markets.find((m) => m.index === index) ?? null;

  if (status === "ok" && !markets.length) return <Empty title="No markets">The program is initialized but no markets exist. Run `pnpm init:devnet`.</Empty>;

  const age = market ? now - market.priceTs : 0;
  const equity = profile ? profile.freeCollateral + profile.lockedCollateral : 0n;

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <div className="flex gap-1">
          {markets.map((m) => (
            <button
              key={m.index}
              onClick={() => setIndex(m.index)}
              className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", m.index === index ? "bg-ink-700 text-ink-100" : "text-ink-400 hover:text-ink-100")}
            >
              {m.symbol}
            </button>
          ))}
        </div>
        {market && (
          <>
            <Stat label="On-chain price" value={fmtPrice(market.price)} sub={`${age}s ago`} />
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-400">Price source</div>
              <div className="mt-1">
                {market.isDemoOracle ? <Badge tone="warn">Demo operator (simulated)</Badge> : <Badge tone="info">Pyth via keeper relay</Badge>}
              </div>
            </div>
            <Stat label="Market max lev." value={fmtLev(market.params.maxLeverageBps)} />
            <Stat label="Taker fee" value={`${market.params.takerFeeBps / 100}%`} />
            <Stat className="ml-auto" label="Account equity" value={fmtUsd(equity)} sub={profile ? `${fmtUsd(profile.freeCollateral)} free` : undefined} />
          </>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Card className="h-[460px] overflow-hidden">
            <PriceChart onchainPrice={market?.price} stopPrice={preview.stop} takeProfitPrice={preview.tp} liqPrice={preview.liq} />
          </Card>
          <Card>
            <CardHeader title={`Open positions (${positions.length})`} />
            <PositionsTable compact />
          </Card>
        </div>
        <div className="order-first space-y-4 xl:order-none">
          {market && <OrderTicket market={market} onPreview={onPreview} />}
          <RiskPanel />
        </div>
      </div>
    </div>
  );
}
