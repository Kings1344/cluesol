"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, RefreshCw } from "lucide-react";
import { CLOSE_REASONS, type HistoryEvent, type MarketView } from "@cluesol/sdk";
import { Empty } from "@/components/ui";
import { useCluesol } from "@/hooks/use-cluesol";
import { useHistory } from "@/hooks/use-history";
import { useCluster } from "@/lib/cluster";
import { cn, fmtDuration, fmtLev, fmtPrice, fmtSignedUsd, fmtSize, fmtUsd } from "@/lib/utils";

const n = (x: any): bigint => {
  try {
    return BigInt(x?.toString?.() ?? x ?? 0);
  } catch {
    return 0n;
  }
};

type Kind = "trade" | "risk" | "account";
type Tone = "good" | "bad" | "warn" | "info" | "neutral";

export interface HistoryRow {
  key: string;
  time: number | null;
  slot: number;
  kind: Kind;
  type: "open" | "close" | "rejected" | "cooldown" | "rules" | "collateral" | "stop" | "profile";
  event: string;
  market?: string;
  side?: 0 | 1;
  size?: bigint;
  entry?: bigint;
  exit?: bigint;
  pnl?: bigint;
  status: { label: string; tone: Tone };
  detail?: string;
  signature: string;
}

const CLOSE_STATUS: { label: string; tone: Tone }[] = [
  { label: "Manual close", tone: "neutral" },
  { label: "Stop-loss", tone: "bad" },
  { label: "Take-profit", tone: "good" },
  { label: "Liquidated", tone: "bad" },
];

export function toRows(events: HistoryEvent[], markets: MarketView[]): HistoryRow[] {
  const byIndex = new Map(markets.map((m) => [m.index, m.symbol]));
  const byAddr = new Map(markets.map((m) => [m.address.toBase58(), m.symbol]));
  const rows: HistoryRow[] = [];
  events.forEach((e, i) => {
    const d = e.data as any;
    const base = { key: `${e.signature}-${i}`, time: e.blockTime, slot: e.slot, signature: e.signature };
    switch (e.name) {
      case "positionOpened":
        rows.push({
          ...base,
          kind: "trade",
          type: "open",
          event: "Open",
          market: byIndex.get(d.marketIndex),
          side: d.side,
          size: n(d.size),
          entry: n(d.entryPrice),
          status: { label: "Executed", tone: "info" },
          detail: `Stop ${fmtPrice(n(d.stopPrice))}, ${fmtLev(n(d.leverageBps))}, risk ${fmtUsd(n(d.riskAmount))}`,
        });
        break;
      case "positionClosed":
        rows.push({
          ...base,
          kind: "trade",
          type: "close",
          event: "Close",
          market: byIndex.get(d.marketIndex),
          side: d.side,
          size: n(d.size),
          entry: n(d.entryPrice),
          exit: n(d.exitPrice),
          pnl: n(d.realizedPnl),
          status: CLOSE_STATUS[d.reason] ?? { label: CLOSE_REASONS[d.reason] ?? "Closed", tone: "neutral" },
          detail: `Loss streak ${d.consecutiveLosses}, today ${fmtSignedUsd(n(d.dailyRealizedPnl))}`,
        });
        break;
      case "orderRejected": {
        const o = d.order ?? {};
        const market = (d.accounts as string[] | undefined)?.map((a) => byAddr.get(a)).find(Boolean);
        rows.push({
          ...base,
          kind: "risk",
          type: "rejected",
          event: d.instruction === "closePosition" || d.instruction === "close_position" ? "Close refused" : "Order refused",
          market,
          side: o.side === 0 || o.side === 1 ? o.side : undefined,
          size: o.size != null ? n(o.size) : undefined,
          status: { label: "Rejected", tone: "bad" },
          detail: d.error?.code ? `${d.error.message} (${d.error.code})` : d.error?.message,
        });
        break;
      }
      case "cooldownActivated":
        rows.push({
          ...base,
          kind: "risk",
          type: "cooldown",
          event: "Cooldown started",
          status: { label: "Cooldown", tone: "warn" },
          detail: `New trades locked until ${new Date(Number(n(d.cooldownUntil)) * 1000).toLocaleTimeString()}`,
        });
        break;
      case "policyUpdated":
        rows.push({
          ...base,
          kind: "risk",
          type: "rules",
          event: d.appliedImmediately ? "Rules updated" : "Loosening queued",
          status: d.appliedImmediately ? { label: "Applied", tone: "good" } : { label: "Timelocked", tone: "warn" },
          detail: `Max loss ${fmtUsd(n(d.policy.maxLossPerTrade))}, ${fmtLev(d.policy.maxLeverageBps)}, daily ${fmtUsd(n(d.policy.dailyLossLimit))}, ${d.policy.maxConsecutiveLosses} losses → ${fmtDuration(d.policy.cooldownSecs)}`,
        });
        break;
      case "profileCreated":
        rows.push({ ...base, kind: "account", type: "profile", event: "Profile created", status: { label: "Confirmed", tone: "good" }, detail: "Risk policy stored on-chain" });
        break;
      case "collateralMoved":
        rows.push({
          ...base,
          kind: "account",
          type: "collateral",
          event: d.deposit ? "Deposit" : "Withdrawal",
          status: { label: "Confirmed", tone: "good" },
          detail: `${fmtUsd(n(d.amount))}, free collateral ${fmtUsd(n(d.freeCollateral))}`,
        });
        break;
      case "stopLossUpdated":
        rows.push({
          ...base,
          kind: "trade",
          type: "stop",
          event: "Stop tightened",
          status: { label: "Applied", tone: "good" },
          detail: `${fmtPrice(n(d.oldStop))} → ${fmtPrice(n(d.newStop))}, risk ${fmtUsd(n(d.riskAmount))}`,
        });
        break;
    }
  });
  return rows.sort((a, b) => (b.time ?? 0) - (a.time ?? 0) || b.slot - a.slot);
}

const TONE: Record<Tone, string> = {
  good: "border-emerald-500/30 bg-emerald-500/10 text-emerald-glow",
  bad: "border-loss/30 bg-loss/10 text-loss",
  warn: "border-warn/30 bg-warn/10 text-warn",
  info: "border-ink-600 bg-ink-800 text-ink-100",
  neutral: "border-ink-700 bg-ink-850 text-ink-300",
};

export function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", TONE[tone])}>{label}</span>;
}

function SideBadge({ side }: { side?: 0 | 1 }) {
  if (side === undefined) return <span className="text-ink-400">—</span>;
  return (
    <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-bold", side === 0 ? "bg-emerald-500/15 text-emerald-glow" : "bg-loss/15 text-loss")}>
      {side === 0 ? "LONG" : "SHORT"}
    </span>
  );
}

const fmtTime = (t: number | null, slot: number) => {
  if (!t) return `slot ${slot}`;
  const d = new Date(t * 1000);
  return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
};

function Table({ rows, compact }: { rows: HistoryRow[]; compact?: boolean }) {
  const { cluster } = useCluster();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-[12px]">
        <thead className="text-[11.5px] text-ink-400">
          <tr className="border-b border-ink-800">
            {["Time", "Event", "Market", "Side", "Size", "Entry", "Exit", "Realized PnL", "Status", ""].map((h, i) => (
              <th key={i} className={cn("px-3 py-2 text-left font-normal", i >= 4 && i <= 7 && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="group border-b border-ink-800/80 align-top last:border-0 hover:bg-ink-850/60">
              <td className="num whitespace-nowrap px-3 py-2 text-ink-400">{fmtTime(r.time, r.slot)}</td>
              <td className="px-3 py-2">
                <div className="text-ink-100">{r.event}</div>
                {!compact && r.detail && <div className="mt-0.5 max-w-[300px] text-[11px] leading-snug text-ink-400">{r.detail}</div>}
              </td>
              <td className="px-3 py-2 text-ink-300">{r.market ?? "—"}</td>
              <td className="px-3 py-2">
                <SideBadge side={r.side} />
              </td>
              <td className="num px-3 py-2 text-right text-ink-300">{r.size !== undefined ? `${fmtSize(r.size)}` : "—"}</td>
              <td className="num px-3 py-2 text-right text-ink-300">{r.entry ? fmtPrice(r.entry) : "—"}</td>
              <td className="num px-3 py-2 text-right text-ink-300">{r.exit ? fmtPrice(r.exit) : "—"}</td>
              <td className={cn("num px-3 py-2 text-right font-semibold", r.pnl === undefined ? "text-ink-400" : r.pnl >= 0n ? "text-emerald-glow" : "text-loss")}>
                {r.pnl === undefined ? "—" : fmtSignedUsd(r.pnl)}
              </td>
              <td className="px-3 py-2">
                <StatusPill {...r.status} />
              </td>
              <td className="px-3 py-2 text-right">
                <a href={cluster.explorer(`tx/${r.signature}`)} target="_blank" rel="noreferrer" className="inline-flex text-ink-400 hover:text-ink-100" aria-label="View transaction on explorer" title="View on explorer">
                  <ExternalLink size={13} />
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PERIODS = [
  { k: "today", label: "Today", secs: 0 },
  { k: "week", label: "Week", secs: 7 * 86400 },
  { k: "month", label: "Month", secs: 30 * 86400 },
  { k: "all", label: "All", secs: Infinity },
] as const;

const TABS = [
  { k: "all", label: "All activity" },
  { k: "trade", label: "Trades" },
  { k: "risk", label: "Risk events" },
  { k: "account", label: "Account" },
] as const;

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="flex h-8 items-center gap-1.5 rounded-md border border-ink-700 bg-ink-850 pl-2.5 pr-1 text-[12px] focus-within:border-emerald-500/60">
      <span className="text-ink-400">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-full cursor-pointer bg-transparent pr-1 text-ink-100 outline-none">
        {options.map(([v, l]) => (
          <option key={v} value={v} className="bg-ink-900">
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Compact recent-trades table for the terminal. */
export function RecentTrades() {
  const { events, loading, error } = useHistory();
  const { markets } = useCluesol();
  const rows = useMemo(() => toRows(events, markets).filter((r) => r.kind === "trade" || r.type === "rejected").slice(0, 15), [events, markets]);
  if (error) return <div className="px-4 py-6 text-[12.5px] text-loss">Couldn&apos;t load history: {error}</div>;
  if (!rows.length) return <Empty title={loading ? "Loading history…" : "No trades yet"}>Opens, closes and refused orders appear here.</Empty>;
  return (
    <div>
      <Table rows={rows} compact />
      <div className="border-t border-ink-800 px-3 py-2 text-right">
        <Link href="/history" className="text-[12px] text-ink-400 hover:text-ink-100">
          Full history with filters
        </Link>
      </div>
    </div>
  );
}

/** Full history with filters (trade history page). */
export function HistoryExplorer() {
  const { events, loading, error, reload } = useHistory();
  const { markets, wallet } = useCluesol();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["k"]>("all");
  const [tab, setTab] = useState<(typeof TABS)[number]["k"]>("all");
  const [type, setType] = useState("all");
  const [side, setSide] = useState("all");
  const [result, setResult] = useState("all");
  const [market, setMarket] = useState("all");

  const all = useMemo(() => toRows(events, markets), [events, markets]);
  const rows = useMemo(() => {
    const now = Date.now() / 1000;
    const startOfDay = new Date().setHours(0, 0, 0, 0) / 1000;
    const p = PERIODS.find((x) => x.k === period)!;
    return all.filter((r) => {
      if (period === "today" && (r.time ?? 0) < startOfDay) return false;
      if (p.secs !== Infinity && period !== "today" && (r.time ?? 0) < now - p.secs) return false;
      if (tab !== "all" && r.kind !== tab) return false;
      if (type !== "all" && r.type !== type) return false;
      if (side !== "all" && String(r.side) !== side) return false;
      if (result === "profit" && !(r.pnl !== undefined && r.pnl >= 0n)) return false;
      if (result === "loss" && !(r.pnl !== undefined && r.pnl < 0n)) return false;
      if (market !== "all" && r.market !== market) return false;
      return true;
    });
  }, [all, period, tab, type, side, result, market]);

  const closes = rows.filter((r) => r.type === "close");
  const wins = closes.filter((r) => (r.pnl ?? 0n) >= 0n).length;
  const net = closes.reduce((a, r) => a + (r.pnl ?? 0n), 0n);
  const rejected = rows.filter((r) => r.type === "rejected").length;
  const filtered = type !== "all" || side !== "all" || result !== "all" || market !== "all" || period !== "all" || tab !== "all";

  if (!wallet)
    return (
      <Empty title="Connect a wallet to see your history">
        <Link href="/connect" className="text-emerald-glow hover:underline">
          Connect wallet
        </Link>
      </Empty>
    );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(
          [
            ["Closed trades", String(closes.length), ""],
            ["Win rate", closes.length ? `${Math.round((wins / closes.length) * 100)}%` : "—", ""],
            ["Net realized PnL", closes.length ? fmtSignedUsd(net) : "—", net > 0n ? "text-emerald-glow" : net < 0n ? "text-loss" : ""],
            ["Orders refused on-chain", String(rejected), rejected ? "text-loss" : ""],
          ] as const
        ).map(([k, v, tone]) => (
          <div key={k} className="rounded-lg border border-ink-800 bg-ink-900 px-3 py-2.5">
            <div className="text-[11.5px] text-ink-400">{k}</div>
            <div className={cn("num mt-1 text-[18px] font-semibold text-ink-100", tone)}>{v}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-ink-800 bg-ink-900">
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-800 p-2.5">
          <div className="flex gap-0.5 rounded-md bg-ink-850 p-0.5" role="group" aria-label="Period">
            {PERIODS.map((p) => (
              <button
                key={p.k}
                onClick={() => setPeriod(p.k)}
                aria-pressed={period === p.k}
                className={cn("rounded px-2.5 py-1 text-[12px]", period === p.k ? "bg-ink-700 text-ink-100" : "text-ink-400 hover:text-ink-100")}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Select
            label="Event"
            value={type}
            onChange={setType}
            options={[
              ["all", "All"],
              ["open", "Opens"],
              ["close", "Closes"],
              ["rejected", "Refused"],
              ["cooldown", "Cooldowns"],
              ["rules", "Rule changes"],
              ["collateral", "Deposits / withdrawals"],
              ["stop", "Stop changes"],
            ]}
          />
          <Select
            label="Side"
            value={side}
            onChange={setSide}
            options={[
              ["all", "All"],
              ["0", "Long"],
              ["1", "Short"],
            ]}
          />
          <Select
            label="Result"
            value={result}
            onChange={setResult}
            options={[
              ["all", "All"],
              ["profit", "Profit"],
              ["loss", "Loss"],
            ]}
          />
          <Select label="Market" value={market} onChange={setMarket} options={[["all", "All"], ...markets.map((m) => [m.symbol, m.symbol] as [string, string])]} />
          <div className="ml-auto flex items-center gap-2">
            {filtered && (
              <button
                onClick={() => {
                  setPeriod("all");
                  setTab("all");
                  setType("all");
                  setSide("all");
                  setResult("all");
                  setMarket("all");
                }}
                className="text-[12px] text-ink-400 hover:text-ink-100"
              >
                Clear filters
              </button>
            )}
            <button onClick={reload} disabled={loading} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-ink-700 px-2.5 text-[12px] text-ink-300 hover:text-ink-100 disabled:opacity-50">
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>

        <div className="flex gap-5 overflow-x-auto border-b border-ink-800 px-3 text-[12.5px]">
          {TABS.map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k)}
              className={cn("-mb-px shrink-0 border-b-2 py-2.5", tab === t.k ? "border-emerald-500 text-ink-100" : "border-transparent text-ink-400 hover:text-ink-100")}
            >
              {t.label}
              <span className="num ml-1.5 text-ink-400">{t.k === "all" ? all.length : all.filter((r) => r.kind === t.k).length}</span>
            </button>
          ))}
        </div>

        {error && <div className="px-3 py-3 text-[12.5px] text-loss">Couldn&apos;t load history: {error}</div>}
        {!rows.length ? (
          <Empty title={loading ? "Loading history…" : all.length ? "Nothing matches these filters" : "No activity yet"}>
            {all.length ? "Try a wider period or clear the filters." : "Opens, closes, refused orders, cooldowns and rule changes appear here once they happen on-chain."}
          </Empty>
        ) : (
          <Table rows={rows} />
        )}
        <div className="border-t border-ink-800 px-3 py-2 text-[11px] text-ink-400">
          Decoded from Cluesol program events in your profile&apos;s most recent 100 transactions. Refused orders only appear if they were recorded on-chain.
        </div>
      </div>
    </div>
  );
}
