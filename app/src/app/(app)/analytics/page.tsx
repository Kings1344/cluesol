"use client";

import Link from "next/link";
import { cooldownRemaining, lossToday, notional, rollDay } from "@cluesol/risk";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui";
import { PolicySummary } from "@/components/policy-summary";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { useHistory } from "@/hooks/use-history";
import { Check, Minus, X } from "lucide-react";
import { toRows, StatusPill } from "@/components/history-table";
import { cn, fmtDuration, fmtLev, fmtSignedUsd, fmtUsd } from "@/lib/utils";

function Panel({ title, right, children, className }: { title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-ink-800 bg-ink-900", className)}>
      <div className="flex items-center justify-between px-4 pt-3.5">
        <h2 className="text-[13px] font-semibold text-ink-100">{title}</h2>
        {right}
      </div>
      <div className="p-4 pt-3">{children}</div>
    </section>
  );
}

/** Ring gauge: green → amber → red bands, filled to `pct`. */
function Ring({ pct, center, sub }: { pct: number; center: string; sub: string }) {
  const p = Math.max(0, Math.min(100, pct));
  const r = 62;
  const c = 2 * Math.PI * r;
  const color = p >= 100 ? "var(--color-loss)" : p >= 70 ? "var(--color-warn)" : "var(--color-emerald-600)";
  return (
    <div className="relative mx-auto h-[170px] w-[170px]">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" style={{ stroke: "var(--color-ink-800)" }} strokeWidth="12" />
        <circle cx="80" cy="80" r={r} fill="none" style={{ stroke: "var(--color-emerald-600)" }} strokeOpacity=".15" strokeWidth="12" strokeDasharray={`${c * 0.7} ${c}`} />
        <circle cx="80" cy="80" r={r} fill="none" style={{ stroke: "var(--color-warn)" }} strokeOpacity=".15" strokeWidth="12" strokeDasharray={`${c * 0.3} ${c}`} strokeDashoffset={-c * 0.7} />
        {p > 0 && <circle cx="80" cy="80" r={r} fill="none" style={{ stroke: color }} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(p / 100) * c} ${c}`} className="transition-all duration-500" />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="num text-[30px] font-semibold leading-none">{center}</div>
        <div className="mt-1 text-[11px] text-ink-400">{sub}</div>
      </div>
    </div>
  );
}

function Bar({ value, max, tone }: { value: number; max: number; tone?: "auto" | "good" }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = tone === "good" ? "bg-emerald-500" : pct >= 100 ? "bg-loss" : pct >= 70 ? "bg-warn" : "bg-emerald-500";
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-ink-700">
      <div className={cn("h-full rounded-full transition-[width] duration-500", color)} style={{ width: `${Math.max(pct > 0 ? 2 : 0, pct)}%` }} />
    </div>
  );
}

function EquityCurve({ pnls }: { pnls: bigint[] }) {
  if (pnls.length < 1) return <div className="flex h-[160px] items-center justify-center text-[13px] text-ink-400">Your realized PnL curve appears after your first closed trade.</div>;
  const cum: number[] = [0];
  pnls.forEach((p) => cum.push(cum[cum.length - 1] + Number(p) / 1e6));
  const W = 600;
  const H = 160;
  const min = Math.min(...cum, 0);
  const max = Math.max(...cum, 0);
  const span = max - min || 1;
  const x = (i: number) => (i / Math.max(1, cum.length - 1)) * (W - 8) + 4;
  const y = (v: number) => H - 12 - ((v - min) / span) * (H - 24);
  const line = cum.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const last = cum[cum.length - 1];
  const stroke = last >= 0 ? "var(--color-up)" : "var(--color-loss)";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[160px] w-full" preserveAspectRatio="none" role="img" aria-label={`Cumulative realized PnL ${last.toFixed(2)} dollars`}>
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} style={{ stroke: "var(--color-ink-600)" }} strokeDasharray="4 4" />
      <path d={`${line}L${x(cum.length - 1)},${y(min)}L${x(0)},${y(min)}Z`} style={{ fill: stroke }} opacity=".08" />
      <path d={line} fill="none" style={{ stroke }} strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {cum.map((v, i) => (i ? <circle key={i} cx={x(i)} cy={y(v)} r="3" style={{ fill: Number(pnls[i - 1]) >= 0 ? "var(--color-up)" : "var(--color-loss)" }} /> : null))}
    </svg>
  );
}

const sgn = (v: number) => `${v >= 0 ? "+" : "-"}$${Math.abs(v).toFixed(2)}`;

function DailyPnlBars({ days }: { days: { day: string; pnl: number }[] }) {
  if (!days.length) return <div className="flex h-[150px] items-center justify-center text-[13px] text-ink-400">Daily bars appear after your first closed trade.</div>;
  const max = Math.max(...days.map((d) => Math.abs(d.pnl)), 0.01);
  return (
    <div>
      <div className="flex h-[150px] items-stretch justify-center gap-2" role="img" aria-label="Realized PnL by day">
        {days.map((d) => {
          const h = (Math.abs(d.pnl) / max) * 50;
          return (
            <div key={d.day} className="group relative flex min-w-0 max-w-[44px] flex-1 flex-col" title={`${d.day}: ${d.pnl >= 0 ? "+" : ""}$${d.pnl.toFixed(2)}`}>
              <div className="flex flex-1 items-end">{d.pnl > 0 && <div className="w-full rounded-t-sm bg-emerald-500/80" style={{ height: `${h * 2}%` }} />}</div>
              <div className="h-px bg-ink-600" />
              <div className="flex flex-1 items-start">{d.pnl < 0 && <div className="w-full rounded-b-sm bg-loss/80" style={{ height: `${h * 2}%` }} />}</div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-center gap-2 text-[10.5px] text-ink-400">
        {days.map((d) => (
          <span key={d.day} className="num min-w-0 max-w-[44px] flex-1 truncate text-center">
            {d.day.split(" ")[1] ?? d.day}
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-ink-400">
        <span>
          {days[0].day} to {days[days.length - 1].day}
        </span>
        <span className="num">
          Best {sgn(Math.max(...days.map((d) => d.pnl)))}, worst {sgn(Math.min(...days.map((d) => d.pnl)))}
        </span>
      </div>
    </div>
  );
}

type ComplianceCheck = { label: string; ok: boolean | null; detail: string };

function ComplianceRow({ c }: { c: ComplianceCheck }) {
  const Icon = c.ok === null ? Minus : c.ok ? Check : X;
  return (
    <li className="flex items-center gap-2.5 py-1.5 text-[12.5px]">
      <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full", c.ok === null ? "bg-ink-700 text-ink-400" : c.ok ? "bg-emerald-500/15 text-emerald-glow" : "bg-loss/15 text-loss")}>
        <Icon size={10} strokeWidth={3} />
      </span>
      <span className="text-ink-300">{c.label}</span>
      <span className="num ml-auto truncate pl-2 text-right text-ink-400">{c.detail}</span>
    </li>
  );
}

export default function AnalyticsPage() {
  const { profile, positions, markets, wallet } = useCluesol();
  const { events } = useHistory();
  const now = useNow();

  if (!profile)
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-glow">
          <ShieldCheck size={22} />
        </div>
        <h1 className="mt-5 text-[24px] font-semibold">{wallet ? "You have no risk rules yet" : "Connect a wallet to see your risk"}</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-ink-400">
          This dashboard shows how much you are allowed to lose today, your losing streak and any active cooldown. It reads them from your on-chain risk profile, which you
          create once by choosing your rules.
        </p>
        <Link href={wallet ? "/policy" : "/connect"} className="mt-6 inline-block">
          <Button size="lg">{wallet ? "Set up your risk rules" : "Connect wallet"}</Button>
        </Link>
      </div>
    );

  const p = profile.policy;
  const s = rollDay(profile.state, BigInt(now));
  const lost = lossToday(s);
  const used = lost + s.openRisk;
  const left = p.dailyLossLimit > used ? p.dailyLossLimit - used : 0n;
  const cd = Number(cooldownRemaining(s, BigInt(now)));
  const usedPct = Number(p.dailyLossLimit) ? (Number(used) / Number(p.dailyLossLimit)) * 100 : 0;
  const canTradeNow = cd === 0 && left > 0n;
  const nextTradeMax = left < p.maxLossPerTrade ? left : p.maxLossPerTrade;

  const byKey = new Map(markets.map((m) => [m.address.toBase58(), m]));
  const exposure = positions.reduce((a, pos) => {
    const m = byKey.get(pos.market.toBase58());
    return a + (m ? notional(pos.size, m.price) : 0n);
  }, 0n);
  const maxPosLev = positions.reduce((a, pos) => (pos.leverageBps > a ? pos.leverageBps : a), 0n);

  const closed = events.filter((e) => e.name === "positionClosed").reverse();
  const pnls = closed.map((e) => BigInt(e.data.realizedPnl.toString()));
  const rows = toRows(events, markets);
  const startOfDay = new Date().setHours(0, 0, 0, 0) / 1000;
  const refusedToday = rows.filter((r) => r.type === "rejected" && (r.time ?? 0) >= startOfDay).length;

  const dayMap = new Map<string, number>();
  for (const e of closed) {
    if (!e.blockTime) continue;
    const day = new Date(e.blockTime * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    dayMap.set(day, (dayMap.get(day) ?? 0) + Number(BigInt(e.data.realizedPnl.toString())) / 1e6);
  }
  const days = [...dayMap.entries()].slice(-14).map(([day, pnl]) => ({ day, pnl }));

  const levOk = positions.filter((x) => x.leverageBps <= BigInt(p.maxLeverageBps)).length;
  const riskOk = positions.filter((x) => x.riskAmount <= p.maxLossPerTrade).length;
  const stopOk = positions.filter((x) => x.stopPrice > 0n).length;
  const pendingSecs = profile.pendingPolicy ? Math.max(0, profile.pendingEffectiveAt - now) : 0;
  const checks: ComplianceCheck[] = [
    { label: "Risk profile on-chain", ok: true, detail: "Active" },
    { label: "Positions within leverage limit", ok: positions.length ? levOk === positions.length : null, detail: positions.length ? `${levOk} of ${positions.length}` : "No positions" },
    { label: "Positions within per-trade risk", ok: positions.length ? riskOk === positions.length : null, detail: positions.length ? `${riskOk} of ${positions.length}` : "No positions" },
    {
      label: "Stop-loss on every position",
      ok: positions.length ? stopOk === positions.length : null,
      detail: positions.length ? `${stopOk} of ${positions.length}${p.requireStopLoss ? ", required" : ""}` : p.requireStopLoss ? "Required" : "Optional",
    },
    { label: "Daily loss within limit", ok: used <= p.dailyLossLimit, detail: `${Math.round(usedPct)}% used` },
    { label: "Cooldown", ok: cd === 0, detail: cd > 0 ? `${fmtDuration(cd)} left` : "Not active" },
    { label: "Rule loosening", ok: profile.pendingPolicy ? null : true, detail: profile.pendingPolicy ? (pendingSecs > 0 ? `Queued, ${fmtDuration(pendingSecs)}` : "Ready to apply") : "None pending" },
  ];
  const breaches = checks.filter((c) => c.ok === false && c.label !== "Cooldown").length;
  const winRate = profile.totalTrades ? Math.round((profile.totalWins / profile.totalTrades) * 100) : 0;

  return (
    <div className="space-y-2">
      {/* Headline answer: how much can I risk right now? */}
      <section className={cn("rounded-lg border px-5 py-5", canTradeNow ? "border-emerald-500/30 bg-emerald-500/[0.06]" : "border-loss/40 bg-loss/[0.07]")}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[13px] text-ink-300">{canTradeNow ? "You can still lose today" : cd > 0 ? "New trades are locked" : "Daily loss limit reached"}</div>
            <div className={cn("num mt-1 text-[44px] font-semibold leading-none tracking-tight", canTradeNow ? "text-ink-100" : "text-loss")}>
              {cd > 0 ? fmtDuration(cd) : fmtUsd(left)}
            </div>
            <div className="mt-2 text-[14px] text-ink-300">
              {canTradeNow
                ? `Your next trade can risk up to ${fmtUsd(nextTradeMax)} at up to ${fmtLev(p.maxLeverageBps)} leverage.`
                : cd > 0
                  ? "Cooldown after your losing streak. Closing positions and withdrawing still work."
                  : "Trading resumes at 00:00 UTC, when the daily window resets."}
            </div>
          </div>
          <Link href="/trade">
            <Button variant={canTradeNow ? "primary" : "secondary"}>{canTradeNow ? "Open the terminal" : "View open positions"}</Button>
          </Link>
        </div>
      </section>

      <div className="grid gap-2 lg:grid-cols-[300px_minmax(0,1fr)_300px]">
        <Panel title="Daily loss limit">
          <Ring pct={usedPct} center={`${Math.round(usedPct)}%`} sub="of today's limit used" />
          <div className="mt-4 space-y-2.5 text-[12.5px]">
            <div className="flex justify-between">
              <span className="text-ink-400">Realized loss today</span>
              <span className="num text-loss">{fmtUsd(lost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-400">Risk in open positions</span>
              <span className="num text-warn">{fmtUsd(s.openRisk)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-400">Remaining allowance</span>
              <span className="num text-emerald-glow">{fmtUsd(left)}</span>
            </div>
            <div className="flex justify-between border-t border-ink-800 pt-2.5">
              <span className="text-ink-400">Daily limit</span>
              <span className="num">{fmtUsd(p.dailyLossLimit)}</span>
            </div>
          </div>
        </Panel>

        <Panel title="Realized PnL" right={<span className={cn("num text-[13px] font-semibold", profile.totalRealizedPnl >= 0n ? "text-emerald-glow" : "text-loss")}>{fmtSignedUsd(profile.totalRealizedPnl)}</span>}>
          <EquityCurve pnls={pnls} />
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-ink-800 pt-3 sm:grid-cols-4">
            {[
              ["Trades", String(profile.totalTrades)],
              ["Win rate", `${winRate}%`],
              ["Today", fmtSignedUsd(s.dailyRealizedPnl)],
              ["Cooldowns", String(profile.cooldownsTriggered)],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="text-[11px] text-ink-400">{k}</div>
                <div className="num mt-0.5 text-[16px] font-semibold">{v}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Losing streak">
          <div className="flex items-baseline gap-2">
            <span className={cn("num text-[34px] font-semibold leading-none", s.consecutiveLosses + 1 >= p.maxConsecutiveLosses && s.consecutiveLosses > 0 ? "text-warn" : "")}>{s.consecutiveLosses}</span>
            <span className="text-[13px] text-ink-400">of {p.maxConsecutiveLosses} before a {fmtDuration(p.cooldownSecs)} cooldown</span>
          </div>
          <div className="mt-3 flex gap-1.5">
            {Array.from({ length: p.maxConsecutiveLosses }).map((_, i) => (
              <span key={i} className={cn("h-2 flex-1 rounded-full", i < s.consecutiveLosses ? "bg-loss" : "bg-ink-700")} />
            ))}
          </div>
          <div className="mt-5 rounded-md border border-ink-800 bg-ink-850 p-3">
            <div className="text-[12px] text-ink-400">Cooldown timer</div>
            <div className={cn("num mt-1 text-[24px] font-semibold", cd > 0 ? "text-loss" : "text-emerald-glow")}>{cd > 0 ? fmtDuration(cd) : "Inactive"}</div>
            {cd > 0 && <Bar value={Number(p.cooldownSecs) - cd} max={Number(p.cooldownSecs)} tone="good" />}
          </div>
          <p className="mt-3 text-[12px] leading-snug text-ink-400">A winning trade resets the streak. Reaching the limit starts the cooldown and resets the count.</p>
        </Panel>
      </div>

      <div className="grid gap-2 lg:grid-cols-3">
        <Panel title="Open exposure">
          <div className="num text-[26px] font-semibold">{fmtUsd(exposure)}</div>
          <div className="text-[12px] text-ink-400">
            notional across {positions.length} open position{positions.length === 1 ? "" : "s"}
          </div>
          <div className="mt-4 space-y-3 text-[12.5px]">
            <div>
              <div className="mb-1.5 flex justify-between">
                <span className="text-ink-400">Open risk vs per-trade max</span>
                <span className="num">
                  {fmtUsd(s.openRisk)} / {fmtUsd(p.maxLossPerTrade)}
                </span>
              </div>
              <Bar value={Number(s.openRisk)} max={Number(p.maxLossPerTrade)} />
            </div>
            <div>
              <div className="mb-1.5 flex justify-between">
                <span className="text-ink-400">Highest position leverage</span>
                <span className="num">
                  {fmtLev(maxPosLev)} / {fmtLev(p.maxLeverageBps)}
                </span>
              </div>
              <Bar value={Number(maxPosLev)} max={p.maxLeverageBps} />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-400">Margin in use</span>
              <span className="num">{fmtUsd(profile.lockedCollateral)}</span>
            </div>
          </div>
        </Panel>

        <Panel
          title="Policy compliance"
          right={<StatusPill label={breaches ? `${breaches} issue${breaches > 1 ? "s" : ""}` : cd > 0 ? "Cooling down" : "Compliant"} tone={breaches ? "bad" : cd > 0 ? "warn" : "good"} />}
        >
          <ul className="-my-1">
            {checks.map((c) => (
              <ComplianceRow key={c.label} c={c} />
            ))}
          </ul>
          <div className="mt-3 rounded-md border border-ink-800 bg-ink-850 px-3 py-2 text-[12px] text-ink-300">
            {refusedToday ? (
              <>
                The program refused <span className="num font-semibold text-loss">{refusedToday}</span> order{refusedToday > 1 ? "s" : ""} today that broke your rules.
              </>
            ) : (
              "No refused orders recorded on-chain today."
            )}
          </div>
        </Panel>

        <Panel title="Recent risk activity" right={<Link href="/history" className="text-[12px] text-emerald-glow hover:underline">All history</Link>}>
          {rows.length === 0 ? (
            <p className="text-[13px] text-ink-400">No activity yet. Trades, refused orders, cooldowns and rule changes appear here.</p>
          ) : (
            <ul className="space-y-2">
              {rows.slice(0, 8).map((r) => (
                <li key={r.key} className="flex items-center gap-2.5 text-[12.5px]">
                  <span className="min-w-0 flex-1 truncate text-ink-100">
                    {r.event}
                    {r.market ? <span className="text-ink-400"> {r.market}</span> : null}
                    {r.pnl !== undefined ? <span className={cn("num ml-1.5", r.pnl >= 0n ? "text-emerald-glow" : "text-loss")}>{fmtSignedUsd(r.pnl)}</span> : null}
                  </span>
                  <StatusPill {...r.status} />
                  <span className="num shrink-0 whitespace-nowrap text-right text-ink-400">{r.time ? new Date(r.time * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel title="Realized PnL by day" right={<span className="text-[11.5px] text-ink-400">From closed trades in your recent history</span>}>
          <DailyPnlBars days={days} />
        </Panel>
        <Panel title="Current risk profile" right={<Link href="/policy" className="text-[12px] text-emerald-glow hover:underline">Edit rules</Link>}>
          <PolicySummary p={p} />
          {profile.pendingPolicy && <p className="mt-2 text-[12px] text-warn">A loosened rule set is queued and waiting for its timelock.</p>}
        </Panel>

      </div>
    </div>
  );
}
