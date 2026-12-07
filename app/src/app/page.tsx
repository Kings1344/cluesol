import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/lib/theme";

const PROGRAM_ID = "DMfyFDwZ6skNapf4X7h9tEcHtdhm2tSUX1mms9vjCoan";
const EXPLORER = `https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`;

/* ---------------------------------------------------------------- hero art */

function TicketField({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className="border-b border-dashed border-carbon/20 pb-1.5">
      <div className="text-[10.5px] font-semibold tracking-wide text-carbon/55">{label}</div>
      <div className={`num mt-0.5 text-[17px] font-semibold leading-tight ${tone === "bad" ? "text-stamp" : "text-carbon"}`}>{value}</div>
    </div>
  );
}

/**
 * The third trade from the devnet demo: two stop-outs, then a 10× long during
 * the cooldown. Numbers come from the same risk math the program runs
 * (6.06 SOL at $150, stop $147, 10× margin → risk $19.99, liq $142.50).
 */
function RefusedTicket() {
  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="float-slow relative">
        <div className="ticket relative rounded-[14px] px-6 pb-6 pt-5 shadow-[0_30px_60px_-28px_rgba(20,30,20,0.45)] sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="condensed text-[24px] font-black leading-none text-[#1d2650]">Order ticket</div>
              <div className="mt-1 text-[11px] text-carbon/60">Ticket 3 today, after 2 losses in a row</div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between rounded-md bg-carbon/[0.06] px-3 py-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#9945ff] to-[#14f195] text-[11px] font-black text-white">S</span>
              <div>
                <div className="text-[15px] font-bold leading-none text-carbon">SOL-PERP</div>
                <div className="num mt-1 text-[11px] text-carbon/60">Mark $150.00</div>
              </div>
            </div>
            <span className="rounded-md bg-[#0f7a55] px-2.5 py-1 text-[12px] font-bold text-white">Long</span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
            <TicketField label="Position size" value="6.06 SOL" />
            <TicketField label="Leverage" value="10×" tone="bad" />
            <TicketField label="Stop-loss" value="$147.00" />
            <TicketField label="Risk amount" value="$19.99" tone="bad" />
            <TicketField label="Margin" value="$90.90" />
            <TicketField label="Est. liquidation" value="$142.50" />
          </div>

          <div className="mt-5 rounded-md border border-stamp/30 bg-stamp/[0.07] px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-bold text-stamp">Blocked by: loss-streak cooldown</span>
              <span className="num shrink-0 text-[11px] font-semibold text-stamp/80">Error 6002</span>
            </div>
            <p className="mt-1 text-[12px] leading-snug text-carbon/75">
              Two losing trades in a row started a 30-minute cooldown. 29 minutes are left, so the program refuses new positions.
            </p>
          </div>

          <div className="stamp pointer-events-none absolute right-[3%] top-[-3%] bg-paper/40 px-3 py-1.5 text-center" role="img" aria-label="Refused by the Cluesol program: cooldown active, error 6002">
            <div className="condensed text-[34px] font-black leading-[0.9] sm:text-[46px]">Refused</div>
            <div className="mt-0.5 text-[11px] font-bold leading-tight">CooldownActive, 6002</div>
          </div>
        </div>
        <div className="ticket absolute inset-0 -z-10 rotate-[3deg] rounded-[14px] opacity-60" aria-hidden />
      </div>

    </div>
  );
}

function RulesCard() {
  return (
    <div className="w-[236px] rounded-2xl border border-ink-800 bg-ink-900 p-4 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.35)]">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10.5px] tracking-wide text-ink-400">Your rules, onchain</span>
        <span className="rounded-full bg-emerald-500/40 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-glow">Active</span>
      </div>
      <ul className="mt-3 space-y-2 text-[12.5px]">
        {[
          ["Cooldown after", "2 losses", false],
          ["Max leverage", "5×", false],
          ["Max loss per trade", "$10.00", false],
          ["Stop-loss required", "Yes", true],
        ].map(([k, v, ok]) => (
          <li key={k as string} className="flex items-center gap-2">
            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${ok ? "bg-emerald-500/50 text-emerald-glow" : "bg-loss/15 text-loss"}`}>{ok ? "✓" : "✕"}</span>
            <span className="text-ink-300">{k}</span>
            <span className="num ml-auto font-medium text-ink-100">{v}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StreakCard() {
  return (
    <div className="w-[220px] rounded-2xl border border-ink-800 bg-ink-900 p-4 shadow-[0_24px_48px_-24px_rgba(0,0,0,0.35)]">
      <span className="font-mono text-[10.5px] tracking-wide text-ink-400">Losing streak</span>
      <div className="mt-2 flex items-end justify-between">
        <span className="num text-[30px] font-semibold leading-none text-ink-100">2 / 2</span>
        <span className="num rounded-full bg-loss/12 px-2 py-0.5 text-[11.5px] font-semibold text-loss">29:12 left</span>
      </div>
      <div className="mt-3 flex gap-1.5">
        <span className="h-2 flex-1 rounded-full bg-loss" />
        <span className="h-2 flex-1 rounded-full bg-loss" />
      </div>
      <p className="mt-2.5 text-[11.5px] leading-snug text-ink-400">New trades are blocked until the cooldown ends.</p>
    </div>
  );
}

/** Ticket in the middle, the rules it broke on the left, the streak that tripped it on the right, joined by dashed arcs. */
function HeroStage() {
  return (
    <div className="relative mx-auto mt-14 max-w-[1040px] text-left md:mt-16">
      <svg aria-hidden viewBox="0 0 1040 520" className="pointer-events-none absolute inset-0 hidden h-full w-full md:block" fill="none" preserveAspectRatio="none">
        <path d="M200 300 C 260 140, 380 90, 470 110" style={{ stroke: "var(--color-ink-600)" }} strokeDasharray="4 6" strokeWidth="1.2" />
        <path d="M840 330 C 800 190, 700 120, 580 120" style={{ stroke: "var(--color-ink-600)" }} strokeDasharray="4 6" strokeWidth="1.2" />
        <circle cx="470" cy="110" r="5" style={{ fill: "var(--color-loss)" }} />
        <circle cx="580" cy="120" r="5" style={{ fill: "var(--color-loss)" }} />
      </svg>
      <div className="relative grid items-center gap-6 md:grid-cols-[1fr_420px_1fr]">
        <div className="float-fast order-2 flex justify-center md:order-1 md:justify-end md:pt-40">
          <div className="md:-rotate-[5deg]">
            <RulesCard />
          </div>
        </div>
        <div className="order-1 md:order-2">
          <div className="relative">
            <RefusedTicket />
          </div>
        </div>
        <div className="float-slow order-3 flex justify-center md:justify-start md:pt-56">
          <div className="md:rotate-[5deg]">
            <StreakCard />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ rule visuals */

function Meter({ pct, over }: { pct: number; over?: boolean }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-ink-700">
      <div className={`h-full rounded-full ${over ? "bg-loss" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, pct)}%` }} />
    </div>
  );
}

const CONTROLS: { title: string; body: string; code: string; visual: React.ReactNode }[] = [
  {
    title: "Maximum loss per trade",
    body: "The move to your stop, plus open and close fees and a slippage allowance, must fit inside your limit. Cluesol sizes the position from it.",
    code: "6008 TradeRiskExceeded",
    visual: (
      <div className="space-y-2">
        <div className="flex justify-between text-[11.5px]">
          <span className="text-ink-400">Risk</span>
          <span className="num text-loss">$19.99 of $10.00</span>
        </div>
        <Meter pct={100} over />
        <div className="flex justify-between text-[11.5px]">
          <span className="text-ink-400">Resized</span>
          <span className="num text-emerald-glow">$9.99 of $10.00</span>
        </div>
        <Meter pct={99.9} />
      </div>
    ),
  },
  {
    title: "Maximum leverage",
    body: "Size divided by margin must stay under your cap and the market's. A small risk amount doesn't buy extra leverage.",
    code: "6007 MaxLeverageExceeded",
    visual: (
      <div>
        <div className="relative h-2 rounded-full bg-gradient-to-r from-emerald-600 from-50% to-loss/60 to-50%">
          <span className="absolute -top-1 left-[50%] h-4 w-0.5 -translate-x-1/2 bg-ink-100" />
          <span className="absolute -top-1.5 right-0 h-5 w-5 translate-x-1/2 rounded-full border-2 border-loss bg-ink-950" />
        </div>
        <div className="num mt-2.5 flex justify-between text-[11px] text-ink-400">
          <span>1×</span>
          <span className="text-ink-100">Your cap 5×</span>
          <span className="text-loss">10×</span>
        </div>
      </div>
    ),
  },
  {
    title: "Daily loss limit",
    body: "Once today's realized losses reach your limit, new trades stop. Before that, today's losses plus open risk plus this trade must fit. Resets at 00:00 UTC.",
    code: "6009 DailyLossLimitReached, 6010 DailyRiskExceeded",
    visual: (
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 44 44" className="h-14 w-14 -rotate-90" aria-hidden>
          <circle cx="22" cy="22" r="18" fill="none" stroke="var(--color-ink-700)" strokeWidth="5" />
          <circle cx="22" cy="22" r="18" fill="none" stroke="#f5a524" strokeWidth="5" strokeLinecap="round" strokeDasharray={`${0.66 * 113} 113`} />
        </svg>
        <div className="text-[11.5px] leading-relaxed">
          <div className="num text-ink-100">$19.71 used of $30</div>
          <div className="text-ink-400">$10.29 left today</div>
        </div>
      </div>
    ),
  },
  {
    title: "Losing-streak cooldown",
    body: "Two settings: how many losses in a row start it, and how long it lasts. New positions are blocked until it ends. Closing and withdrawing still work.",
    code: "6002 CooldownActive",
    visual: (
      <div className="flex items-center gap-3">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-8 rounded-full bg-loss" />
          <span className="h-2.5 w-8 rounded-full bg-loss" />
        </div>
        <span className="num rounded-md border border-loss/30 bg-loss/10 px-2 py-1 text-[12px] font-semibold text-loss">29:12 left</span>
      </div>
    ),
  },
  {
    title: "Stop-loss requirement",
    body: "With this setting on, an order without a stop is refused. Any stop you do set must be on the correct side of entry: below it for a long, above it for a short.",
    code: "6003 StopLossRequired, 6004 InvalidStopLoss",
    visual: (
      <div className="space-y-1.5 text-[11.5px]">
        <div className="flex items-center gap-2">
          <span className="w-12 text-ink-400">Entry</span>
          <span className="h-px flex-1 bg-ink-300" />
          <span className="num text-ink-100">$150.00</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-12 text-ink-400">Stop</span>
          <span className="h-px flex-1 border-t border-dashed border-loss" />
          <span className="num text-loss">$147.00</span>
        </div>
      </div>
    ),
  },
  {
    title: "Liquidation buffer",
    body: "When an order has a stop, it must sit at least your buffer (a % of entry) before the liquidation price, so the stop fires first.",
    code: "6011 LiquidationSafety",
    visual: (
      <div className="space-y-1.5 text-[11.5px]">
        <div className="flex items-center gap-2">
          <span className="w-12 text-ink-400">Stop</span>
          <span className="h-px flex-1 border-t border-dashed border-loss" />
          <span className="num text-loss">$147.00</span>
        </div>
        <div className="flex items-center gap-2 pl-12 text-emerald-glow">
          <span className="num">gap $4.50, needs $1.50</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-12 text-ink-400">Liq.</span>
          <span className="h-px flex-1 border-t border-dotted border-warn" />
          <span className="num text-warn">$142.50</span>
        </div>
      </div>
    ),
  },
];

const STEPS = [
  { title: "Configure your trading rules", body: "Pick Conservative, Balanced or Aggressive, or set your own limits. One transaction stores them in a profile account tied to your wallet." },
  { title: "Connect your Solana wallet", body: "Phantom or Solflare on devnet. Deposit test USDC as collateral. Your rules, streak and daily loss live on-chain, not in the browser." },
  { title: "Trade inside your limits", body: "Enter how much you're willing to lose and where your stop goes. Cluesol sizes the position and simulates it against the program before you sign." },
  { title: "Rule-breaking trades are refused", body: "The program runs its 8 checks when the order arrives. If one fails, the transaction fails with a named error and no position is opened." },
];

/** The order `validate_order` runs its checks in, from the program source. */
/**
 * The 8 ordered checks in `validate_order` (crates/cluesol-risk), shared by
 * `validate_trade` and `open_position`. Six enforce the six risk controls;
 * two (order size, take-profit side) are order-validity checks with no setting.
 */
const CHECKS: { name: string; codes: string; control: boolean }[] = [
  { name: "Order size", codes: "6001", control: false },
  { name: "Losing-streak cooldown", codes: "6002", control: true },
  { name: "Stop-loss requirement", codes: "6003, 6004", control: true },
  { name: "Take-profit side", codes: "6005", control: false },
  { name: "Margin and maximum leverage", codes: "6006, 6007", control: true },
  { name: "Maximum loss per trade", codes: "6008", control: true },
  { name: "Daily loss limit", codes: "6009, 6010", control: true },
  { name: "Liquidation buffer", codes: "6011", control: true },
];

/* --------------------------------------------------------------------- page */

export default function Landing() {
  return (
    <div className="theme-home min-h-screen overflow-x-clip bg-ink-950 text-ink-100">
      <div className="hero-glow">
        <header className="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-5 pt-2">
          <Logo />
          <nav aria-label="Sections" className="mx-auto hidden items-center gap-0.5 rounded-full border border-ink-800 bg-ink-900/75 p-1 backdrop-blur md:flex">
            {[
              ["#how", "How it works"],
              ["#controls", "Risk controls"],
              ["#onchain", "Onchain"],
            ].map(([h, l]) => (
              <a key={h} href={h} className="rounded-full px-4 py-1.5 text-[13.5px] font-medium text-ink-300 hover:bg-ink-850 hover:text-ink-100">
                {l}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <ThemeToggle />
            <Link href="/connect" className="inline-flex h-10 items-center rounded-full bg-deep px-5 text-[14px] font-semibold text-deep-text hover:opacity-90">
              Launch Cluesol
            </Link>
          </div>
        </header>

        <section className="mx-auto max-w-[1200px] px-5 pb-20 pt-14 text-center md:pb-28 md:pt-20">
          <a
            href={EXPLORER}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-3 font-mono text-[11.5px] tracking-[0.08em] text-ink-400 hover:text-ink-100"
          >
            <span className="h-px w-8 bg-ink-600" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            LIVE ON SOLANA DEVNET
            <span className="h-px w-8 bg-ink-600" />
          </a>
          <h1 className="display mx-auto mt-6 text-[clamp(2.5rem,6.6vw,5.4rem)] font-semibold leading-[1] [text-wrap:balance]">
            <span className="block">Trade with discipline.</span>
            <span className="hl">Enforced by code.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[46ch] text-[17px] leading-relaxed text-ink-300 sm:text-[18px]">
            Cluesol turns your personal trading rules into onchain restrictions. Set your limits once. Every trade must obey them.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/connect" className="inline-flex h-12 items-center gap-2.5 rounded-full bg-deep pl-6 pr-2 text-[15px] font-semibold text-deep-text hover:opacity-90">
              Launch Cluesol
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-deep-text text-deep" aria-hidden>
                →
              </span>
            </Link>
            <a href="#how" className="inline-flex h-12 items-center rounded-full bg-emerald-500 px-7 text-[15px] font-semibold text-[#06210f] hover:bg-emerald-400">
              How it works
            </a>
          </div>

          <HeroStage />

          <dl className="mx-auto mt-16 grid max-w-[720px] grid-cols-3 divide-x divide-ink-800 rounded-2xl border border-ink-800 bg-ink-900/70 py-5 backdrop-blur">
            {[
              ["6", "risk controls you set"],
              ["8", "checks the program runs on every order"],
              ["0", "positions opened when one fails"],
            ].map(([v, l]) => (
              <div key={l} className="px-3">
                <dt className="num text-[26px] font-semibold text-ink-100">{v}</dt>
                <dd className="mx-auto mt-1 max-w-[18ch] text-[12px] leading-snug text-ink-400">{l}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {/* A. How it works */}
      <section id="how" className="scroll-mt-6 border-t border-ink-800">
        <div className="mx-auto max-w-[1200px] px-5 py-20 md:py-24">
          <div className="grid gap-5 md:grid-cols-[1fr_1.3fr] md:items-end">
            <h2 className="display text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.02] [text-wrap:balance]">How Cluesol works</h2>
            <p className="max-w-[54ch] text-[16px] leading-relaxed text-ink-300">
              Four steps. The first two happen once. After that, every order you place goes through the same checks, in the website and again in the program.
            </p>
          </div>
          <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className={`relative rounded-2xl border p-5 ${i === 3 ? "border-loss/30 bg-loss/[0.05]" : "border-ink-800 bg-ink-900"}`}>
                <span className={`num flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold ${i === 3 ? "bg-loss/15 text-loss" : "bg-emerald-500/15 text-emerald-glow"}`}>{i + 1}</span>
                <h3 className="mt-5 text-[16px] font-semibold leading-snug text-ink-100">{s.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-400">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* B. Risk controls */}
      <section id="controls" className="scroll-mt-6 border-t border-ink-800 bg-ink-900/40">
        <div className="mx-auto max-w-[1200px] px-5 py-20 md:py-24">
          <h2 className="display text-[clamp(2rem,4.4vw,3.4rem)] max-w-[16ch] font-semibold leading-[1.02] [text-wrap:balance]">Six risk controls between you and a bad trade</h2>
          <p className="mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-300">
            You set them once, as seven settings in your profile (the cooldown has two: streak length and duration). Each control is enforced by a check in the program with its own error code. The figures use the Balanced preset: $10 per trade, 5× leverage, $30 a day, 30 minutes after two losses.
          </p>
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CONTROLS.map((c) => (
              <article key={c.title} className="flex flex-col rounded-2xl border border-ink-800 bg-ink-900 p-5 transition-colors hover:border-ink-700">
                <div className="flex min-h-[78px] flex-col justify-center rounded-xl border border-ink-800 bg-ink-950/60 p-4">{c.visual}</div>
                <h3 className="mt-5 text-[16px] font-semibold text-ink-100">{c.title}</h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-ink-400">{c.body}</p>
                <div className="num mt-4 text-[11.5px] text-ink-400">
                  Refused with <span className="text-loss">{c.code}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* C. Onchain enforcement */}
      <section id="onchain" className="scroll-mt-6 border-t border-ink-800">
        <div className="mx-auto grid max-w-[1200px] gap-12 px-5 py-20 md:py-24 lg:grid-cols-[1fr_1.05fr] lg:items-start">
          <div>
            <h2 className="display text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.02] [text-wrap:balance]">The website previews. The program decides.</h2>
            <p className="mt-5 max-w-[52ch] text-[16px] leading-relaxed text-ink-300">
              Opening a position is a Solana transaction to the Cluesol program. Before any position account is created, it runs 8 checks against your stored profile: one for each of your six risk controls, plus two that make sure the order itself is valid. Calling
              the program directly or from another app goes through the same checks.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                ["One profile per wallet", "Your rules, losing streak, cooldown timer and daily loss sit in an account derived from your wallet. It can't be closed or re-created, so reconnecting never resets them."],
                ["Tighten now, loosen later", "Stricter rules apply as soon as the transaction confirms. Looser rules are queued behind a timelock set in the program's config, so you can't raise limits mid-tilt."],
                ["Refusals leave a record", "With recording on, a refused order lands on-chain as a failed transaction with its error, so it shows in your history and on Explorer."],
                ["Stops run at the onchain price", "A keeper executes stop-loss and take-profit triggers at the price stored in the market account. Gaps and delays can still lose more than planned."],
              ].map(([t, b]) => (
                <li key={t} className="flex gap-3.5">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                  <div>
                    <div className="text-[15px] font-semibold text-ink-100">{t}</div>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-ink-400">{b}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-ink-800 bg-ink-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink-100">What happens when you press Place order</span>
              <a href={EXPLORER} target="_blank" rel="noreferrer" className="num text-[11.5px] text-ink-400 underline decoration-ink-600 underline-offset-4 hover:text-ink-100">
                {PROGRAM_ID.slice(0, 6)}…{PROGRAM_ID.slice(-6)}
              </a>
            </div>
            <ol className="mt-5 space-y-0">
              <li className="flex gap-3 border-l border-ink-700 pb-4 pl-4">
                <div>
                  <div className="text-[13px] font-medium text-ink-100">Website simulates the order</div>
                  <p className="text-[12.5px] text-ink-400">validate_trade runs the same 8 checks against the deployed program before you sign. Nothing changes onchain.</p>
                </div>
              </li>
              <li className="flex gap-3 border-l border-ink-700 pb-4 pl-4">
                <div>
                  <div className="text-[13px] font-medium text-ink-100">You sign open_position</div>
                  <p className="text-[12.5px] text-ink-400">
                    First, protocol guards: trading not paused, market active, price fresh, and your slippage limit if you set one. Then the 8 checks, in this order:
                  </p>
                  <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
                    {CHECKS.map((c, i) => (
                      <li key={c.name} className="flex items-center gap-2 rounded-md border border-ink-800 bg-ink-950/60 px-2.5 py-1.5 text-[12px] text-ink-300">
                        <span className="num w-4 text-ink-400">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          {c.name}
                          {!c.control && <span className="text-ink-400"> (order validity)</span>}
                        </span>
                        <span className="num shrink-0 text-[11px] text-ink-400">{c.codes}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2.5 text-[12px] text-ink-400">Last, your free collateral must cover margin plus the opening fee.</p>
                </div>
              </li>
              <li className="grid gap-2 pl-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3">
                  <div className="text-[12.5px] font-semibold text-emerald-glow">All pass</div>
                  <p className="mt-1 text-[12px] leading-snug text-ink-400">Position opens against the house pool and its risk counts toward today&apos;s limit.</p>
                </div>
                <div className="rounded-xl border border-loss/30 bg-loss/[0.06] p-3">
                  <div className="text-[12.5px] font-semibold text-loss">First failure</div>
                  <p className="mt-1 text-[12px] leading-snug text-ink-400">The transaction fails with that check&apos;s error code. No position, no margin taken.</p>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* D. Final CTA */}
      <section className="px-5 pb-20">
        <div className="cta-glow mx-auto max-w-[1200px] overflow-hidden rounded-3xl border border-ink-800 px-6 py-14 text-center sm:px-12 sm:py-20">
          <h2 className="display text-[clamp(2rem,4.4vw,3.4rem)] mx-auto max-w-[18ch] font-semibold leading-[1.02] [text-wrap:balance]">Write your rules down. Let the chain hold you to them.</h2>
          <p className="mx-auto mt-5 max-w-[48ch] text-[16px] leading-relaxed text-ink-300">
            Connect a wallet, pick a preset, and your first rule-checked trade is a few clicks away. Devnet only, with test USDC.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/connect" className="inline-flex h-12 items-center rounded-full bg-deep px-7 text-[15px] font-semibold text-deep-text hover:opacity-90">
              Launch Cluesol
            </Link>
            <Link href="/policy" className="inline-flex h-12 items-center rounded-full border border-ink-600 bg-ink-950/40 px-7 text-[15px] font-semibold text-ink-100 hover:bg-ink-850">
              Set your trading rules
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-ink-800">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-8 md:flex-row md:items-start md:justify-between">
          <Logo />
          <p className="max-w-[70ch] text-[12.5px] leading-relaxed text-ink-400">
            Devnet MVP with test USDC. Trades settle against a house pool in Cluesol&apos;s own engine, not an external perp exchange. Stop-losses are triggers executed by a
            keeper at the onchain price, so gaps and delays can lose more than planned.
          </p>
        </div>
      </footer>
    </div>
  );
}
