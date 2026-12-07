"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { isLoosening, usd, validatePolicy, type Policy } from "@cluesol/risk";
import { Lock, ShieldCheck } from "lucide-react";
import { Button, Toggle } from "@/components/ui";
import { TxFeedback } from "@/components/tx-feedback";
import { PolicySummary } from "@/components/policy-summary";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { useTx } from "@/hooks/use-tx";
import { cn, fmtDuration, fmtLev, fmtUsd, microToInput, parseUsd } from "@/lib/utils";

type PresetId = "conservative" | "balanced" | "aggressive" | "custom";

const PRESETS: { id: Exclude<PresetId, "custom">; name: string; blurb: string; policy: Policy }[] = [
  {
    id: "conservative",
    name: "Conservative",
    blurb: "Small losses, low leverage, long breaks after a bad run.",
    policy: { maxLossPerTrade: usd(5), maxLeverageBps: 30_000, dailyLossLimit: usd(15), maxConsecutiveLosses: 2, cooldownSecs: 3600, requireStopLoss: true, minLiqBufferBps: 200 },
  },
  {
    id: "balanced",
    name: "Balanced",
    blurb: "The default. Room to trade, with a hard stop on tilt.",
    policy: { maxLossPerTrade: usd(10), maxLeverageBps: 50_000, dailyLossLimit: usd(30), maxConsecutiveLosses: 2, cooldownSecs: 1800, requireStopLoss: true, minLiqBufferBps: 100 },
  },
  {
    id: "aggressive",
    name: "Aggressive",
    blurb: "Bigger size and the market's full leverage. Stops still required.",
    policy: { maxLossPerTrade: usd(25), maxLeverageBps: 100_000, dailyLossLimit: usd(75), maxConsecutiveLosses: 3, cooldownSecs: 900, requireStopLoss: true, minLiqBufferBps: 50 },
  },
];

interface FormState {
  maxLoss: string;
  maxLev: string;
  daily: string;
  maxConsec: string;
  cooldownMin: string;
  requireStop: boolean;
  bufferPct: string;
}

const toForm = (p: Policy): FormState => ({
  maxLoss: microToInput(p.maxLossPerTrade),
  maxLev: String(p.maxLeverageBps / 10_000),
  daily: microToInput(p.dailyLossLimit),
  maxConsec: String(p.maxConsecutiveLosses),
  cooldownMin: String(p.cooldownSecs / 60),
  requireStop: p.requireStopLoss,
  bufferPct: String(p.minLiqBufferBps / 100),
});

const fromForm = (f: FormState): Policy => ({
  maxLossPerTrade: parseUsd(f.maxLoss),
  maxLeverageBps: Math.round(Number(f.maxLev) * 10_000),
  dailyLossLimit: parseUsd(f.daily),
  maxConsecutiveLosses: Math.round(Number(f.maxConsec)),
  cooldownSecs: Math.round(Number(f.cooldownMin) * 60),
  requireStopLoss: f.requireStop,
  minLiqBufferBps: Math.round(Number(f.bufferPct) * 100),
});

const same = (a: Policy, b: Policy) => JSON.stringify(toForm(a)) === JSON.stringify(toForm(b));

function BoxInput({ id, label, help, value, onChange, prefix, suffix }: { id: string; label: string; help: string; value: string; onChange: (v: string) => void; prefix?: string; suffix?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block rounded-md border border-ink-700 bg-ink-850 px-3 pb-2 pt-1.5 focus-within:border-emerald-500/60">
        <span className="block text-[11.5px] text-ink-400">{label}</span>
        <span className="mt-0.5 flex items-center">
          {prefix && <span className="mr-1 text-[14px] text-ink-400">{prefix}</span>}
          <input id={id} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className="num w-full min-w-0 bg-transparent text-[15px] font-medium text-ink-100 outline-none" />
          {suffix && <span className="ml-1.5 shrink-0 text-[12px] text-ink-400">{suffix}</span>}
        </span>
      </label>
      <p className="mt-1.5 text-[11.5px] leading-snug text-ink-400">{help}</p>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 text-[12px] font-semibold text-ink-300">{title}</legend>
      <div className="space-y-3.5">{children}</div>
    </fieldset>
  );
}

export default function PolicyPage() {
  const { client, profile, config, wallet } = useCluesol();
  const { state, run, reset } = useTx();
  const now = useNow();
  const [form, setForm] = useState<FormState>(toForm(PRESETS[1].policy));
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (profile && !touched) setForm(toForm(profile.policy));
  }, [profile, touched]);

  const policy = useMemo(() => fromForm(form), [form]);
  const selected: PresetId = PRESETS.find((p) => same(p.policy, policy))?.id ?? "custom";
  const validation = useMemo(() => {
    try {
      validatePolicy(policy, 500_000);
      if (policy.maxLeverageBps > 100_000) return "Cluesol markets allow at most 10×, so a higher cap would never be used.";
      return null;
    } catch {
      if (policy.dailyLossLimit < policy.maxLossPerTrade) return "The daily limit must be at least the per-trade limit.";
      if (policy.maxLeverageBps < 10_000) return "Leverage must be at least 1×.";
      if (policy.maxConsecutiveLosses < 1 || policy.maxConsecutiveLosses > 20) return "Losing streak must be between 1 and 20 trades.";
      if (policy.cooldownSecs > 7 * 86_400) return "Cooldown can be at most 7 days.";
      if (policy.minLiqBufferBps > 5_000) return "Liquidation buffer can be at most 50%.";
      return "Every limit must be greater than zero.";
    }
  }, [policy]);
  const loosening = profile ? isLoosening(profile.policy, policy) : false;
  const unchanged = profile ? same(profile.policy, policy) : false;
  const set = (k: keyof FormState) => (v: string) => {
    setTouched(true);
    setForm((f) => ({ ...f, [k]: v }));
  };
  const pick = (p: Policy) => {
    setTouched(true);
    setForm(toForm(p));
  };
  const submit = () => client && run(profile ? "Rule update" : "Risk profile creation", () => (profile ? client.updatePolicy(policy) : client.initializeProfile(policy)));
  const pendingLeft = profile?.pendingPolicy ? profile.pendingEffectiveAt - now : 0;

  return (
    <div className="grid gap-2 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-2">
        <div>
          <h1 className="text-[18px] font-semibold text-ink-100">{profile ? "Risk management" : "Set your risk rules"}</h1>
          <p className="mt-0.5 max-w-[70ch] text-[12.5px] text-ink-400">
            Limits stored in your Solana account. The Cluesol program checks every order against them and refuses the ones that break a rule.
          </p>
        </div>

        <section className="rounded-lg border border-ink-800 bg-ink-900 p-3">
          <div className="flex flex-wrap gap-1 rounded-md bg-ink-850 p-1" role="radiogroup" aria-label="Risk preset">
            {PRESETS.map((pr) => {
              const on = selected === pr.id;
              return (
                <button
                  key={pr.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(pr.policy)}
                  className={cn("flex-1 rounded px-3 py-1.5 text-[12.5px] font-medium transition-colors", on ? "bg-emerald-500/15 text-emerald-glow ring-1 ring-emerald-500/40" : "text-ink-400 hover:text-ink-100")}
                >
                  {pr.name}
                </button>
              );
            })}
            <span
              role="radio"
              aria-checked={selected === "custom"}
              className={cn("flex-1 rounded px-3 py-1.5 text-center text-[12.5px] font-medium", selected === "custom" ? "bg-emerald-500/15 text-emerald-glow ring-1 ring-emerald-500/40" : "text-ink-400")}
              title="Selected automatically when your values match no preset"
            >
              Custom
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(() => {
              const pr = PRESETS.find((x) => x.id === selected);
              const pol = pr?.policy ?? policy;
              return (
                [
                  ["Per trade", fmtUsd(pol.maxLossPerTrade, 0)],
                  ["Leverage", fmtLev(pol.maxLeverageBps).replace(".00", "")],
                  ["Daily", fmtUsd(pol.dailyLossLimit, 0)],
                  ["Cooldown", `${pol.maxConsecutiveLosses} losses, ${fmtDuration(pol.cooldownSecs)}`],
                  ["Liq. buffer", `${pol.minLiqBufferBps / 100}%`],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded border border-ink-800 px-2.5 py-1.5">
                  <div className="text-[10.5px] text-ink-400">{k}</div>
                  <div className="num truncate text-[12.5px] text-ink-100">{v}</div>
                </div>
              ));
            })()}
          </div>
          <p className="mt-2 text-[11.5px] text-ink-400">{PRESETS.find((x) => x.id === selected)?.blurb ?? "Your own values. Edit any field below."}</p>
        </section>

        <section className="rounded-lg border border-ink-800 bg-ink-900">
          <div className="flex items-center justify-between border-b border-ink-800 px-4 py-3">
            <div>
              <h2 className="text-[14px] font-semibold text-ink-100">Risk settings</h2>
              <p className="text-[11.5px] text-ink-400">6 risk controls, 7 settings. Tighter values apply when the transaction confirms; looser ones wait for the timelock.</p>
            </div>
            <span className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium", profile ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-glow" : "border-ink-700 text-ink-400")}>
              {profile ? "Enforced on-chain" : "Not created"}
            </span>
          </div>
          <div className="grid gap-x-6 gap-y-6 p-4 md:grid-cols-2">
            <Group title="Per-trade limits">
              <BoxInput id="maxLoss" label="Maximum loss per trade" help="Move to your stop plus fees and slippage. Bigger orders are refused." prefix="$" value={form.maxLoss} onChange={set("maxLoss")} />
              <BoxInput id="maxLev" label="Maximum leverage" help="Size divided by margin. Refused above this even when the risk is small." suffix="×" value={form.maxLev} onChange={set("maxLev")} />
            </Group>
            <Group title="Daily loss limit">
              <BoxInput id="daily" label="Daily loss limit" help="Today's realized losses plus open risk plus the new trade must fit. Resets at 00:00 UTC." prefix="$" value={form.daily} onChange={set("daily")} />
              <div className="rounded-md border border-ink-800 bg-ink-850/50 px-3 py-2 text-[11.5px] text-ink-400">
                With these values you can take about{" "}
                <span className="num text-ink-100">
                  {policy.maxLossPerTrade > 0n ? Math.floor(Number(policy.dailyLossLimit) / Number(policy.maxLossPerTrade)) : 0}
                </span>{" "}
                full-size losses before the day locks.
              </div>
            </Group>
            <Group title="Losing-streak cooldown">
              <BoxInput id="maxConsec" label="Losing trades before cooldown" help="Losses in a row that start the cooldown. A win resets the count." suffix="trades" value={form.maxConsec} onChange={set("maxConsec")} />
              <BoxInput id="cooldown" label="Cooldown duration" help="New trades are blocked this long. Closing and withdrawing still work." suffix="min" value={form.cooldownMin} onChange={set("cooldownMin")} />
            </Group>
            <Group title="Stop-loss and liquidation buffer">
              <div>
                <div className="flex items-center justify-between gap-4 rounded-md border border-ink-700 bg-ink-850 px-3 py-2.5">
                  <div>
                    <div className="text-[13px] font-medium text-ink-100">Stop-loss required</div>
                    <div className="text-[11.5px] text-ink-400">{form.requireStop ? "On" : "Off"}</div>
                  </div>
                  <Toggle checked={form.requireStop} onChange={(v) => (setTouched(true), setForm((f) => ({ ...f, requireStop: v })))} />
                </div>
                <p className="mt-1.5 text-[11.5px] leading-snug text-ink-400">Refuse any order without a stop on the correct side of entry.</p>
              </div>
              <BoxInput id="buffer" label="Liquidation buffer" help="Minimum gap between your stop and liquidation, as a share of entry. Checked whenever an order has a stop." suffix="% of entry" value={form.bufferPct} onChange={set("bufferPct")} />
            </Group>
          </div>

          <div className="space-y-3 border-t border-ink-800 p-4">
            {validation && <div className="text-[13px] text-loss">{validation}</div>}
            {loosening && !validation && (
              <div className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn/[0.07] px-3 py-2 text-[12.5px] text-warn">
                <Lock size={14} className="mt-0.5 shrink-0" />
                This loosens at least one rule, so it will be queued on-chain and can only be applied after {fmtDuration(config?.policyTimelockSecs ?? 0)}. Tighter rules apply
                immediately.
              </div>
            )}
            <TxFeedback state={state} onClose={reset} />
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" disabled={!client || !!validation || state.kind === "pending" || unchanged} onClick={submit}>
                <ShieldCheck size={16} /> {profile ? (loosening ? "Queue rule changes" : "Save rules on-chain") : "Create risk profile on-chain"}
              </Button>
              {!wallet && <span className="text-[13px] text-ink-400">Connect a wallet first.</span>}
              {unchanged && <span className="text-[13px] text-ink-400">These are your current rules.</span>}
              {profile && state.kind === "success" && (
                <Link href="/trade" className="text-[13px] text-emerald-glow hover:underline">
                  Go to the terminal
                </Link>
              )}
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-2">
        <section className="rounded-lg border border-ink-800 bg-ink-900 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold">Summary: enforced now</h2>
            <span className={cn("rounded px-2 py-0.5 text-[11.5px] font-semibold", profile ? "bg-emerald-500/15 text-emerald-glow" : "bg-ink-700 text-ink-300")}>{profile ? "Active" : "Not created"}</span>
          </div>
          <div className="mt-2">{profile ? <PolicySummary p={profile.policy} /> : <p className="py-6 text-center text-[13px] text-ink-400">No rules are stored for this wallet yet. Nothing is enforced until the creation transaction confirms.</p>}</div>
        </section>
        {profile && !unchanged && (
          <section className="rounded-lg border border-ink-800 bg-ink-900 p-4">
            <h2 className="text-[13px] font-semibold">Your unsaved edits</h2>
            <ul className="mt-2 space-y-1.5 text-[12px]">
              {(
                [
                  ["Max loss per trade", fmtUsd(profile.policy.maxLossPerTrade), fmtUsd(policy.maxLossPerTrade)],
                  ["Max leverage", fmtLev(profile.policy.maxLeverageBps), fmtLev(policy.maxLeverageBps)],
                  ["Daily loss limit", fmtUsd(profile.policy.dailyLossLimit), fmtUsd(policy.dailyLossLimit)],
                  ["Losses before cooldown", String(profile.policy.maxConsecutiveLosses), String(policy.maxConsecutiveLosses)],
                  ["Cooldown", fmtDuration(profile.policy.cooldownSecs), fmtDuration(policy.cooldownSecs)],
                  ["Stop required", profile.policy.requireStopLoss ? "On" : "Off", policy.requireStopLoss ? "On" : "Off"],
                  ["Liq. buffer", `${profile.policy.minLiqBufferBps / 100}%`, `${policy.minLiqBufferBps / 100}%`],
                ] as const
              )
                .filter(([, a, b]) => a !== b)
                .map(([k, a, b]) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span className="text-ink-400">{k}</span>
                    <span className="num">
                      <span className="text-ink-400 line-through">{a}</span> <span className="text-ink-100">{b}</span>
                    </span>
                  </li>
                ))}
            </ul>
            <p className="mt-2 text-[11.5px] text-ink-400">{loosening ? "Includes a loosening, so it will be timelocked." : "Tighter only, so it applies as soon as it confirms."}</p>
          </section>
        )}
        {profile?.pendingPolicy && (
          <section className="rounded-lg border border-warn/30 bg-ink-900 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold">Queued changes</h2>
              <span className="num rounded bg-warn/15 px-2 py-0.5 text-[11.5px] font-semibold text-warn">{pendingLeft > 0 ? `${fmtDuration(pendingLeft)} left` : "Ready to apply"}</span>
            </div>
            <div className="mt-2">
              <PolicySummary p={profile.pendingPolicy} />
            </div>
            <div className="mt-3 flex gap-2">
              <Button size="sm" disabled={pendingLeft > 0 || !client} onClick={() => client && run("Apply queued rules", () => client.applyPendingPolicy())}>
                Apply
              </Button>
              <Button size="sm" variant="ghost" disabled={!client} onClick={() => client && run("Cancel queued rules", () => client.cancelPendingPolicy())}>
                Cancel
              </Button>
            </div>
          </section>
        )}
        <section className="rounded-lg border border-ink-800 bg-ink-900 p-4 text-[12.5px] leading-relaxed text-ink-400">
          Why the timelock? Raising limits right after a loss is the impulse Cluesol exists to stop. Your profile can&apos;t be closed or re-created, so reconnecting or using
          another app never resets your streak, cooldown or daily loss.
        </section>
      </div>
    </div>
  );
}
