"use client";

import { useEffect, useRef, useState } from "react";
import { CandlestickSeries, ColorType, createChart, type IChartApi, type IPriceLine, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { fetchPythCandles, fetchHermesPrice } from "@cluesol/sdk";
import { cn } from "@/lib/utils";

const RESOLUTIONS = [
  { label: "1m", min: 1, hours: 6 },
  { label: "5m", min: 5, hours: 24 },
  { label: "15m", min: 15, hours: 72 },
  { label: "1h", min: 60, hours: 24 * 10 },
];

interface Props {
  /** on-chain execution price (micro-USD) */
  onchainPrice?: bigint;
  stopPrice?: bigint;
  takeProfitPrice?: bigint;
  liqPrice?: bigint;
}

export function PriceChart({ onchainPrice, stopPrice, takeProfitPrice, liqPrice }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lines = useRef<IPriceLine[]>([]);
  const [res, setRes] = useState(RESOLUTIONS[1]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [last, setLast] = useState<number | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const c = createChart(el.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "#6b7a76", fontSize: 11, attributionLogo: false },
      grid: { vertLines: { color: "#141918" }, horzLines: { color: "#141918" } },
      rightPriceScale: { borderColor: "#1d2423" },
      timeScale: { borderColor: "#1d2423", timeVisible: true },
      crosshair: { vertLine: { color: "#2a3331" }, horzLine: { color: "#2a3331" } },
    });
    series.current = c.addSeries(CandlestickSeries, {
      upColor: "#10b981",
      downColor: "#f2555a",
      borderVisible: false,
      wickUpColor: "#10b981",
      wickDownColor: "#f2555a",
    });
    chart.current = c;
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
      lines.current = [];
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const candles = await fetchPythCandles(res.min, res.hours);
        if (cancelled || !series.current) return;
        series.current.setData(candles.map((k) => ({ ...k, time: k.time as UTCTimestamp })));
        setLast(candles.at(-1)?.close ?? null);
        setStatus(candles.length ? "ok" : "error");
      } catch {
        if (!cancelled) setStatus("error");
      }
    };
    load();
    const t = setInterval(async () => {
      try {
        const p = await fetchHermesPrice();
        if (!series.current || cancelled) return;
        const v = Number(p.price) / 1e6;
        const bucket = Math.floor(p.publishTime / (res.min * 60)) * res.min * 60;
        const data = series.current.data();
        const prev = data.at(-1) as any;
        if (prev && prev.time === bucket) series.current.update({ time: bucket as UTCTimestamp, open: prev.open, high: Math.max(prev.high, v), low: Math.min(prev.low, v), close: v });
        else if (!prev || bucket > prev.time) series.current.update({ time: bucket as UTCTimestamp, open: prev?.close ?? v, high: v, low: v, close: v });
        setLast(v);
      } catch {
        /* keep last */
      }
    }, 4_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [res]);

  useEffect(() => {
    const s = series.current;
    if (!s) return;
    lines.current.forEach((l) => s.removePriceLine(l));
    lines.current = [];
    const add = (p: bigint | undefined, title: string, color: string, style = 2) => {
      if (!p || p <= 0n) return;
      lines.current.push(s.createPriceLine({ price: Number(p) / 1e6, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title }));
    };
    add(onchainPrice, "on-chain", "#93a29e", 0);
    add(stopPrice, "stop", "#f2555a");
    add(takeProfitPrice, "target", "#10b981");
    add(liqPrice, "liq", "#f0b429", 1);
  }, [onchainPrice, stopPrice, takeProfitPrice, liqPrice, status]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-ink-700/70 px-3 py-2">
        <div className="flex gap-1">
          {RESOLUTIONS.map((r) => (
            <button key={r.label} onClick={() => setRes(r)} className={cn("rounded px-2 py-1 text-xs font-medium", r.label === res.label ? "bg-ink-700 text-ink-100" : "text-ink-400 hover:text-ink-100")}>
              {r.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-[11px] text-ink-400">
          SOL/USD · Pyth (live, off-chain reference){last !== null && <span className="num ml-2 text-ink-100">${last.toFixed(3)}</span>}
        </span>
      </div>
      <div className="relative min-h-[320px] flex-1">
        <div ref={el} className="absolute inset-0" />
        {status !== "ok" && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-ink-400">{status === "loading" ? "Loading Pyth candles…" : "Chart data unavailable (Pyth Benchmarks unreachable)."}</div>
        )}
      </div>
    </div>
  );
}
