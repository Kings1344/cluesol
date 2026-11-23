import Link from "next/link";
import { ArrowRight, Ban, Clock, Gauge, Layers, ShieldCheck, Target, TrendingDown } from "lucide-react";
import { Logo } from "@/components/logo";

const RULES = [
  { icon: Target, title: "Max loss per trade", body: "Size is derived from what you're willing to lose and where your stop is, never from a leverage slider." },
  { icon: Gauge, title: "Max leverage", body: "Effective leverage is computed on-chain from size and margin. Above your cap, the transaction fails." },
  { icon: TrendingDown, title: "Daily loss limit", body: "Realized losses plus risk already open count against today's allowance." },
  { icon: Clock, title: "Loss streak cooldown", body: "Hit your consecutive-loss limit and new risk is locked until the cooldown expires." },
  { icon: ShieldCheck, title: "Mandatory stop-loss", body: "Every position needs a stop on the correct side of entry, safely beyond liquidation." },
  { icon: Layers, title: "No back doors", body: "Profiles can't be reset, stops can only tighten, and loosening a rule waits behind a timelock." },
];

const STEPS = [
  ["Connect", "Phantom, Solflare or any Wallet Standard wallet."],
  ["Set your rules", "Stored in a PDA tied to your wallet. Tightening is instant; loosening is time-locked."],
  ["Trade risk-first", "Enter side, risk and stop. Cluesol computes size, margin, leverage and liquidation."],
  ["The program decides", "Every order is validated inside the Solana program. Violations revert."],
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-ink-950">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <div className="flex items-center gap-2">
          <a href="#how" className="hidden rounded-md px-3 py-2 text-sm text-ink-300 hover:text-ink-100 sm:block">
            How it works
          </a>
          <Link href="/connect" className="inline-flex h-9 items-center rounded-lg bg-emerald-500 px-4 text-sm font-semibold text-[#04120c] hover:bg-emerald-400">
            Launch Cluesol
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-20 pt-16 sm:pt-24">
        <div className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 px-3 py-1 text-xs text-ink-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Solana perpetuals · risk-first · devnet
        </div>
        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight text-ink-100 sm:text-6xl">
          Trade with discipline.
          <br />
          <span className="text-emerald-glow">Enforced by code.</span>
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-300 sm:text-lg">
          Cluesol turns your personal trading rules into onchain restrictions. Set your limits once. Every trade must obey them.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link href="/connect" className="inline-flex h-12 items-center gap-2 rounded-lg bg-emerald-500 px-6 text-[15px] font-semibold text-[#04120c] hover:bg-emerald-400">
            Launch Cluesol <ArrowRight size={16} />
          </Link>
          <a href="#how" className="inline-flex h-12 items-center rounded-lg border border-ink-600 px-6 text-[15px] font-semibold text-ink-100 hover:bg-ink-800">
            How it works
          </a>
        </div>

        <div className="mt-16 grid gap-px overflow-hidden rounded-xl border border-ink-700 bg-ink-700 sm:grid-cols-3">
          <div className="bg-ink-900 p-6">
            <div className="text-xs uppercase tracking-wider text-ink-400">The problem</div>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">
              Perp venues hand you 50x and a size box. After two losses, the next click is usually the biggest — and the worst.
            </p>
          </div>
          <div className="bg-ink-900 p-6">
            <div className="text-xs uppercase tracking-wider text-ink-400">The usual fix</div>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">Journals, alerts and willpower. All of them can be ignored in the moment that matters.</p>
          </div>
          <div className="bg-ink-900 p-6">
            <div className="text-xs uppercase tracking-wider text-emerald-glow">Cluesol</div>
            <p className="mt-2 text-sm leading-relaxed text-ink-100">
              Your rules live in a Solana program. A trade that breaks them doesn&apos;t get a warning — it fails to execute.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-ink-800 bg-ink-900/50">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="text-2xl font-semibold tracking-tight text-ink-100">Your rules, checked at the execution boundary</h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-400">The frontend previews them. The program enforces them. Bypassing the UI changes nothing.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RULES.map((r) => (
              <div key={r.title} className="rounded-xl border border-ink-700 bg-ink-900 p-5">
                <r.icon size={18} className="text-emerald-glow" />
                <div className="mt-3 text-sm font-semibold text-ink-100">{r.title}</div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{r.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-2xl font-semibold tracking-tight text-ink-100">How it works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-4">
          {STEPS.map(([t, b], i) => (
            <li key={t} className="rounded-xl border border-ink-700 p-5">
              <div className="num text-xs text-emerald-glow">0{i + 1}</div>
              <div className="mt-2 text-sm font-semibold text-ink-100">{t}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-400">{b}</p>
            </li>
          ))}
        </ol>

        <div className="mt-12 overflow-hidden rounded-xl border border-loss/30 bg-loss/5">
          <div className="flex items-center gap-2 border-b border-loss/20 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-loss">
            <Ban size={14} /> Example: revenge trade after two losses
          </div>
          <pre className="num overflow-x-auto px-5 py-4 text-[12.5px] leading-6 text-ink-300">
{`> open_position  SOL-PERP  long  10.00x  stop 147.00
Program log: CLUESOL TRADE REJECTED
Program log: Cooldown active. Try again in 30 minutes.
Error Code: CooldownActive. Error Number: 6002`}
          </pre>
        </div>

        <p className="mt-10 text-xs leading-relaxed text-ink-400">
          Devnet MVP. Positions execute on Cluesol&apos;s native devnet engine against a house pool, with prices relayed from Pyth by a keeper
          (and an operator-priced SOL-DEMO market for live demos). Stop-losses are triggers executed by keepers, not guaranteed fills: gaps,
          oracle delays and slippage can produce losses larger than planned.
        </p>
      </section>
    </div>
  );
}
