"use client";

import dynamic from "next/dynamic";

// The terminal depends on the wallet, chain data and live prices, so it is rendered in the browser only.
const TradeScreen = dynamic(() => import("@/components/trade-screen"), {
  ssr: false,
  loading: () => <div className="py-24 text-center text-[13px] text-ink-400">Loading terminal…</div>,
});

export default function TradePage() {
  return <TradeScreen />;
}
