"use client";

import { PositionsTable, unrealized } from "@/components/positions-table";
import { Card, CardHeader, Stat } from "@/components/ui";
import { useCluesol } from "@/hooks/use-cluesol";
import { fmtLev, fmtSignedUsd, fmtUsd } from "@/lib/utils";

export default function PositionsPage() {
  const { positions, markets, profile } = useCluesol();
  const byKey = new Map(markets.map((m) => [m.address.toBase58(), m]));
  const upnl = positions.reduce((a, p) => a + unrealized(p, byKey.get(p.market.toBase58())).net, 0n);
  const notional = positions.reduce((a, p) => {
    const m = byKey.get(p.market.toBase58());
    return a + (m ? (p.size * m.price) / 1_000_000_000n : 0n);
  }, 0n);
  const equity = profile ? profile.freeCollateral + profile.lockedCollateral + upnl : 0n;
  const lev = equity > 0n ? (notional * 10_000n) / equity : 0n;

  return (
    <div className="space-y-4">
      <Card className="grid grid-cols-2 gap-4 p-4 md:grid-cols-6">
        <Stat label="Account equity" value={fmtUsd(equity)} sub="collateral + uPnL" />
        <Stat label="Available" value={fmtUsd(profile?.freeCollateral ?? 0n)} />
        <Stat label="Margin in use" value={fmtUsd(profile?.lockedCollateral ?? 0n)} />
        <Stat label="Unrealized PnL" value={fmtSignedUsd(upnl)} tone={upnl >= 0n ? "good" : "bad"} />
        <Stat label="Realized PnL (all time)" value={fmtSignedUsd(profile?.totalRealizedPnl ?? 0n)} tone={(profile?.totalRealizedPnl ?? 0n) >= 0n ? "good" : "bad"} />
        <Stat label="Account leverage" value={fmtLev(lev)} />
      </Card>
      <Card>
        <CardHeader title="Open positions" subtitle="Live mark from the on-chain market price" />
        <PositionsTable />
      </Card>
    </div>
  );
}
