"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DEMO_POLICY, isLoosening, validatePolicy, type Policy } from "@cluesol/risk";
import { Lock, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardHeader, Field, Input, Toggle } from "@/components/ui";
import { TxFeedback } from "@/components/tx-feedback";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { useTx } from "@/hooks/use-tx";
import { PolicySummary } from "@/components/policy-summary";
import { fmtDuration, microToInput, parseUsd } from "@/lib/utils";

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

export default function PolicyPage() {
  const { client, profile, config, wallet } = useCluesol();
  const { state, run, reset } = useTx();
  const now = useNow();
  const [form, setForm] = useState<FormState>(toForm(DEMO_POLICY));
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (profile && !touched) setForm(toForm(profile.policy));
  }, [profile, touched]);

  const policy = useMemo(() => fromForm(form), [form]);
  const validation = useMemo(() => {
    try {
      validatePolicy(policy, 500_000);
      return null;
    } catch {
      if (policy.dailyLossLimit < policy.maxLossPerTrade) return "Daily limit must be at least the per-trade limit.";
      if (policy.maxLeverageBps < 10_000 || policy.maxLeverageBps > 500_000) return "Leverage must be between 1x and 50x.";
      if (policy.maxConsecutiveLosses < 1 || policy.maxConsecutiveLosses > 20) return "Consecutive losses must be 1–20.";
      if (policy.cooldownSecs > 7 * 86_400) return "Cooldown can be at most 7 days.";
      if (policy.minLiqBufferBps > 5_000) return "Liquidation buffer can be at most 50%.";
      return "Every limit must be greater than zero.";
    }
  }, [policy]);
  const loosening = profile ? isLoosening(profile.policy, policy) : false;
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setTouched(true);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  const submit = () =>
    client && run(profile ? "Update rules" : "Create risk profile", () => (profile ? client.updatePolicy(policy) : client.initializeProfile(policy)));

  const pendingLeft = profile?.pendingPolicy ? profile.pendingEffectiveAt - now : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <Card>
        <CardHeader
          title={profile ? "Edit your trading rules" : "Set your trading rules"}
          subtitle="Saved to a program-derived account owned by Cluesol and keyed to your wallet."
          right={
            <Button size="sm" variant="outline" onClick={() => (setTouched(true), setForm(toForm(DEMO_POLICY)))}>
              Demo preset
            </Button>
          }
        />
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Maximum loss per trade" hint="sizes every position">
            <Input prefix="$" inputMode="decimal" value={form.maxLoss} onChange={set("maxLoss")} />
          </Field>
          <Field label="Maximum leverage">
            <Input inputMode="decimal" value={form.maxLev} onChange={set("maxLev")} suffix="x" />
          </Field>
          <Field label="Daily loss limit" hint="realized + open risk">
            <Input prefix="$" inputMode="decimal" value={form.daily} onChange={set("daily")} />
          </Field>
          <Field label="Max consecutive losses">
            <Input inputMode="numeric" value={form.maxConsec} onChange={set("maxConsec")} suffix="trades" />
          </Field>
          <Field label="Cooldown after the streak">
            <Input inputMode="numeric" value={form.cooldownMin} onChange={set("cooldownMin")} suffix="minutes" />
          </Field>
          <Field label="Min gap between stop and liquidation">
            <Input inputMode="decimal" value={form.bufferPct} onChange={set("bufferPct")} suffix="% of entry" />
          </Field>
          <div className="flex items-center justify-between rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 sm:col-span-2">
            <div>
              <div className="text-sm font-medium text-ink-100">Mandatory stop-loss</div>
              <div className="text-xs text-ink-400">Reject any position opened without a stop on the correct side of entry.</div>
            </div>
            <Toggle checked={form.requireStop} onChange={(v) => (setTouched(true), setForm((f) => ({ ...f, requireStop: v })))} />
          </div>
        </div>
        <div className="space-y-3 border-t border-ink-700/70 p-4">
          {validation && <div className="text-sm text-loss">{validation}</div>}
          {loosening && !validation && (
            <div className="flex items-start gap-2 rounded-lg border border-warn/30 bg-warn/8 px-3 py-2 text-xs text-warn">
              <Lock size={14} className="mt-0.5 shrink-0" />
              This loosens at least one rule. It will be queued on-chain and can only be applied after {fmtDuration(config?.policyTimelockSecs ?? 0)}. Tighter rules apply instantly.
            </div>
          )}
          <TxFeedback state={state} onClose={reset} />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" disabled={!client || !!validation || state.kind === "pending"} onClick={submit}>
              <ShieldCheck size={16} /> {profile ? (loosening ? "Queue changes" : "Save rules") : "Create profile on-chain"}
            </Button>
            {!wallet && <span className="text-xs text-ink-400">Connect a wallet first.</span>}
            {profile && state.kind === "success" && (
              <Link href="/trade" className="text-sm text-emerald-glow hover:underline">
                Go to the terminal →
              </Link>
            )}
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title="Active policy" right={profile ? <Badge tone="good">On-chain</Badge> : <Badge>Not created</Badge>} />
          <div className="px-4 py-2">{profile ? <PolicySummary p={profile.policy} /> : <p className="py-6 text-center text-xs text-ink-400">No profile yet for this wallet.</p>}</div>
        </Card>
        {profile?.pendingPolicy && (
          <Card>
            <CardHeader title="Pending (time-locked)" right={<Badge tone="warn">{pendingLeft > 0 ? fmtDuration(pendingLeft) : "ready"}</Badge>} />
            <div className="px-4 py-2">
              <PolicySummary p={profile.pendingPolicy} />
            </div>
            <div className="flex gap-2 border-t border-ink-700/70 p-3">
              <Button size="sm" disabled={pendingLeft > 0 || !client} onClick={() => client && run("Apply pending rules", () => client.applyPendingPolicy())}>
                Apply
              </Button>
              <Button size="sm" variant="ghost" disabled={!client} onClick={() => client && run("Cancel pending rules", () => client.cancelPendingPolicy())}>
                Cancel
              </Button>
            </div>
          </Card>
        )}
        <Card className="p-4 text-xs leading-relaxed text-ink-400">
          Why the timelock? Raising limits right after a loss is exactly the impulse Cluesol exists to stop. Profiles also can&apos;t be closed or re-created, so
          reconnecting or switching frontends never resets your streak, cooldown or daily PnL.
        </Card>
      </div>
    </div>
  );
}
