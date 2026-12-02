"use client";

import { useEffect, useRef, useState } from "react";
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { fetchPythCandles, fetchHermesPrice, type Candle } from "@cluesol/sdk";
import { cn } from "@/lib/utils";

const RESOLUTIONS = [
  { label: "1m", min: 1, hours: 6 },
  { label: "5m", min: 5, hours: 24 },
  { label: "15m", min: 15, hours: 72 },
  { label: "1h", min: 60, hours: 24 * 10 },
  { label: "4h", min: 240, hours: 24 * 40 },
];

const UP = "#22c38e";
const DOWN = "#e5535f";

interface Props {
  /** on-chain execution price (micro-USD) */
  onchainPrice?: bigint;
  stopPrice?: bigint;
  takeProfitPrice?: bigint;
  liqPrice?: bigint;
}

type Ohlc = Pick<Candle, "open" | "high" | "low" | "close">;

export function PriceChart({ onchainPrice, stopPrice, takeProfitPrice, liqPrice }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const vol = useRef<ISeriesApi<"Histogram"> | null>(null);
  const lines = useRef<IPriceLine[]>([]);
  const [res, setRes] = useState(RESOLUTIONS[1]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [legend, setLegend] = useState<Ohlc | null>(null);
  const [hover, setHover] = useState<Ohlc | null>(null);
  const [showVol, setShowVol] = useState(true);
  const [hasVol, setHasVol] = useState(false);

  useEffect(() => {
    if (!el.current) return;
    const c = createChart(el.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#74878f",
        fontSize: 11,
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        attributionLogo: false,
      },
      grid: { vertLines: { color: "rgba(44,63,71,0.35)" }, horzLines: { color: "rgba(44,63,71,0.35)" } },
      rightPriceScale: { borderColor: "#1f2f36", scaleMargins: { top: 0.08, bottom: 0.22 } },
      timeScale: { borderColor: "#1f2f36", timeVisible: true, secondsVisible: false, rightOffset: 6, barSpacing: 8 },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "#4a626c", style: LineStyle.Dashed, labelBackgroundColor: "#1f2f36" },
        horzLine: { color: "#4a626c", style: LineStyle.Dashed, labelBackgroundColor: "#1f2f36" },
      },
    });
    series.current = c.addSeries(CandlestickSeries, {
      upColor: UP,
      downColor: DOWN,
      borderVisible: false,
      wickUpColor: UP,
      wickDownColor: DOWN,
      priceLineColor: "#4a626c",
    });
    vol.current = c.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
    c.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    c.subscribeCrosshairMove((p) => {
      const d = p.seriesData.get(series.current!) as unknown as Ohlc | undefined;
      setHover(d && "open" in d ? d : null);
    });
    chart.current = c;
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
      vol.current = null;
      lines.current = [];
    };
  }, []);

  useEffect(() => {
    vol.current?.applyOptions({ visible: showVol });
  }, [showVol]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setStatus("loading");
      try {
        const candles = await fetchPythCandles(res.min, res.hours);
        if (cancelled || !series.current) return;
        series.current.setData(candles.map((k) => ({ time: k.time as UTCTimestamp, open: k.open, high: k.high, low: k.low, close: k.close })));
        const withVol = candles.some((k) => k.volume != null);
        setHasVol(withVol);
        vol.current?.setData(
          withVol ? candles.map((k) => ({ time: k.time as UTCTimestamp, value: k.volume ?? 0, color: k.close >= k.open ? "rgba(34,195,142,0.35)" : "rgba(229,83,95,0.35)" })) : [],
        );
        const l = candles.at(-1);
        setLegend(l ?? null);
        setStatus(candles.length ? "ok" : "error");
        chart.current?.timeScale().scrollToRealTime();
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
        const prev = data.at(-1) as unknown as (Ohlc & { time: number }) | undefined;
        let next: Ohlc;
        if (prev && prev.time === bucket) next = { open: prev.open, high: Math.max(prev.high, v), low: Math.min(prev.low, v), close: v };
        else if (!prev || bucket > prev.time) next = { open: prev?.close ?? v, high: v, low: v, close: v };
        else return;
        series.current.update({ time: bucket as UTCTimestamp, ...next });
        setLegend(next);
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
    const add = (p: bigint | undefined, title: string, color: string, style: LineStyle = LineStyle.Dashed) => {
      if (!p || p <= 0n) return;
      lines.current.push(s.createPriceLine({ price: Number(p) / 1e6, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title }));
    };
    add(onchainPrice, "on-chain", "#9fb0b7", LineStyle.Solid);
    add(stopPrice, "stop", DOWN);
    add(takeProfitPrice, "target", UP);
    add(liqPrice, "liq", "#f5a524", LineStyle.Dotted);
  }, [onchainPrice, stopPrice, takeProfitPrice, liqPrice, status]);

  const o = hover ?? legend;
  const up = o ? o.close >= o.open : true;
  const chg = o && o.open ? ((o.close - o.open) / o.open) * 100 : 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink-800 px-2 py-1.5">
        <div className="flex gap-0.5" role="tablist" aria-label="Timeframe">
          {RESOLUTIONS.map((r) => (
            <button
              key={r.label}
              role="tab"
              aria-selected={r.label === res.label}
              onClick={() => setRes(r)}
              className={cn("num rounded px-2 py-1 text-[11.5px]", r.label === res.label ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-100")}
            >
              {r.label}
            </button>
          ))}
        </div>
        {hasVol && (
          <button onClick={() => setShowVol((v) => !v)} className={cn("rounded px-2 py-1 text-[11.5px]", showVol ? "text-ink-100" : "text-ink-400 hover:text-ink-100")} aria-pressed={showVol}>
            Volume
          </button>
        )}
        <span className="ml-auto text-[11px] text-ink-400">Off-chain reference: Pyth, Binance fallback</span>
      </div>
      <div className="relative min-h-[300px] flex-1">
        {o && (
          <div className="num pointer-events-none absolute left-2 top-1.5 z-10 flex flex-wrap gap-x-2.5 text-[11px] text-ink-400">
            <span className="text-ink-300">SOL/USD {res.label}</span>
            {(["open", "high", "low", "close"] as const).map((k) => (
              <span key={k}>
                {k[0].toUpperCase()} <span className={up ? "text-emerald-glow" : "text-loss"}>{o[k].toFixed(2)}</span>
              </span>
            ))}
            <span className={up ? "text-emerald-glow" : "text-loss"}>
              {chg >= 0 ? "+" : ""}
              {chg.toFixed(2)}%
            </span>
          </div>
        )}
        <div ref={el} className="absolute inset-0" />
        {status !== "ok" && (
          <div className="absolute inset-0 flex items-center justify-center text-[12px] text-ink-400">
            {status === "loading" ? "Loading candles…" : "Chart data unavailable: price feeds unreachable."}
          </div>
        )}
      </div>
    </div>
  );
}
