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
                <div className="text-[15px] font-bold leading-none text-carbon">SOL-DEMO</div>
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

/* -------------------------------------------------------- product mockups */

/** The order panel, sized by risk. Numbers from the risk engine: 3.03 SOL at $150, stop $147, 5× → risk $9.99, liq $127.50. */
function OrderMock() {
  return (
    <div className="w-full max-w-[340px] rounded-2xl border border-white/70 bg-white/95 p-5 text-left text-[#18181b] shadow-[0_30px_60px_-30px_rgba(40,20,0,0.45)]">
      <div className="flex items-center justify-between">
        <span className="serif text-[20px]">New order</span>
        <span className="rounded-full bg-[#18181b] px-2.5 py-0.5 text-[11px] font-medium text-white">SOL-DEMO</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
        <span className="rounded-lg border border-emerald-600/50 bg-emerald-50 py-2 text-center font-semibold text-emerald-700">Buy / Long</span>
        <span className="rounded-lg border border-zinc-200 py-2 text-center text-zinc-400">Sell / Short</span>
      </div>
      {[
        ["I'm willing to lose", "$10.00"],
        ["Stop-loss", "$147.00"],
      ].map(([k, v]) => (
        <div key={k} className="mt-3">
          <div className="text-[11.5px] text-zinc-500">{k}</div>
          <div className="num mt-1 rounded-lg border border-zinc-200 px-3 py-2 text-[14px] font-medium">{v}</div>
        </div>
      ))}
      <dl className="mt-4 space-y-1.5 border-t border-zinc-100 pt-3 text-[12px]">
        {[
          ["Position size", "3.03 SOL"],
          ["Leverage", "5×"],
          ["Max loss incl. fees", "$9.99"],
          ["Liquidation", "$127.50"],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-zinc-500">{k}</dt>
            <dd className="num font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ChecksMock() {
  return (
    <div className="w-full max-w-[340px] rounded-2xl border border-white/70 bg-white/95 p-5 text-left text-[#18181b] shadow-[0_30px_60px_-30px_rgba(0,30,60,0.45)]">
      <div className="flex items-center justify-between">
        <span className="serif text-[20px]">Pre-trade check</span>
        <span className="text-[11px] text-zinc-500">simulated onchain</span>
      </div>
      <ul className="mt-4 space-y-2 text-[12.5px]">
        {["Losing-streak cooldown", "Stop-loss requirement", "Maximum leverage", "Max loss per trade", "Daily loss limit", "Liquidation buffer"].map((c) => (
          <li key={c} className="flex items-center gap-2.5 rounded-lg bg-zinc-50 px-3 py-2">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[9px] font-bold text-white">✓</span>
            {c}
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-xl bg-[#18181b] py-2.5 text-center text-[13px] font-semibold text-white">Place long order</div>
    </div>
  );
}

function RefusedMock() {
  return (
    <div className="w-full max-w-[340px] rounded-2xl border border-white/70 bg-white/95 p-5 text-left text-[#18181b] shadow-[0_30px_60px_-30px_rgba(60,10,0,0.5)]">
      <div className="flex items-center gap-2 text-[12px] text-zinc-500">
        <span className="h-2 w-2 rounded-full bg-[#d64550]" /> Cluesol program <span>· just now</span>
      </div>
      <div className="serif mt-2 text-[24px] leading-tight">Order refused.</div>
      <p className="mt-1 text-[12.5px] text-zinc-600">Two losses in a row started a 30-minute cooldown. 29 minutes left.</p>
      <dl className="mt-4 overflow-hidden rounded-xl border border-zinc-200 text-[12.5px]">
        {[
          ["Market", "SOL-DEMO, Long"],
          ["Leverage", "10×"],
          ["Error", "6002 CooldownActive"],
        ].map(([k, v], i) => (
          <div key={k} className={`flex justify-between px-3 py-2.5 ${i === 2 ? "bg-zinc-50 font-semibold" : "border-b border-zinc-200"}`}>
            <dt className="text-zinc-500">{k}</dt>
            <dd className={`num ${i === 2 ? "text-[#c93a46]" : ""}`}>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex justify-end gap-2 text-[12.5px]">
        <span className="rounded-full border border-zinc-200 px-3.5 py-1.5">History</span>
        <span className="rounded-full bg-[#18181b] px-3.5 py-1.5 font-medium text-white">View on Explorer</span>
      </div>
    </div>
  );
}

/** Painterly backdrop panel that product cards sit on. */
function Canvas({ tone = "dawn", className = "", children }: { tone?: "dawn" | "sky" | "ember"; className?: string; children: React.ReactNode }) {
  return <div className={`canvas canvas-${tone} relative flex items-center justify-center overflow-hidden rounded-[28px] ${className}`}>{children}</div>;
}

const FAQ: [string, string][] = [
  ["How is this different from a normal stop-loss?", "A stop-loss limits one trade. Cluesol limits you: how much a trade can lose, how much leverage you use, how much you can lose in a day, and whether you can trade at all after a losing streak. Orders that break those rules are refused by the program."],
  ["Can I just turn the rules off when I'm frustrated?", "Tighter rules apply as soon as the transaction confirms. Looser rules wait behind a timelock set in the program's config, and your profile can't be closed or re-created, so reconnecting doesn't reset a streak."],
  ["What actually stops a bad order?", "The Cluesol program on Solana. It runs 8 ordered checks on every order. If one fails, the transaction fails with that check's error code and no position is opened. The website only previews the same checks."],
  ["Can someone bypass it by calling the program directly?", "No. Positions only exist as Cluesol accounts and collateral sits in a Cluesol vault, so every path to a position goes through the same checks."],
  ["Is it live? Is my money at risk?", "Cluesol runs on Solana devnet with a test USDC token. Nothing on it is real money."],
  ["Where do prices come from?", "SOL-PERP follows the live SOL/USD price, posted by a keeper. SOL-DEMO's price is set by a demo operator, so the losing-streak demo can be shown on cue."],
];

/* --------------------------------------------------------------------- page */

export default function Landing() {
  return (
    <div className="theme-home min-h-screen overflow-x-clip bg-ink-900 text-ink-100">
      <div className="bg-[#18181b] px-4 py-2 text-center text-[12.5px] text-white">
        <span className="mr-2 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#18181b]">NEW</span>
        Live on Solana devnet. Try the SOL-DEMO market with test USDC.
      </div>

      <header className="sticky top-0 z-30 border-b border-ink-800/70 bg-ink-900/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-5">
          <Logo />
          <nav aria-label="Sections" className="mx-auto hidden items-center gap-7 text-[14px] text-ink-300 md:flex">
            <a href="#product" className="hover:text-ink-100">Product</a>
            <a href="#controls" className="hover:text-ink-100">Risk controls</a>
            <a href="#onchain" className="hover:text-ink-100">Onchain</a>
            <a href="#faq" className="hover:text-ink-100">FAQ</a>
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <ThemeToggle />
            <Link href="/connect" className="inline-flex h-10 items-center rounded-xl bg-deep px-4 text-[14px] font-medium text-deep-text hover:opacity-90">
              Launch Cluesol
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="px-3 pt-3 sm:px-4">
        <div className="mx-auto max-w-[1360px] rounded-[32px] bg-ink-950 px-5 pb-6 pt-16 text-center sm:pt-24">
          <h1 className="serif mx-auto max-w-[16ch] text-[clamp(2.6rem,6.6vw,5.4rem)] leading-[1.02] tracking-[-0.035em] [text-wrap:balance]">
            Trade with discipline. Enforced by code.
          </h1>
          <p className="mx-auto mt-6 max-w-[50ch] text-[17px] leading-relaxed text-ink-300 sm:text-[18px]">
            Cluesol turns your personal trading rules into onchain restrictions. Set your limits once. Every trade must obey them.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/connect" className="inline-flex h-12 items-center rounded-xl bg-deep px-6 text-[15px] font-medium text-deep-text shadow-[0_8px_20px_-8px_rgba(0,0,0,0.5)] hover:opacity-90">
              Launch Cluesol
            </Link>
            <a href="#product" className="inline-flex h-12 items-center rounded-xl border border-ink-700 bg-ink-900 px-6 text-[15px] font-medium text-ink-100 hover:bg-ink-850">
              How it works
            </a>
          </div>
          <a href={EXPLORER} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 text-[13px] text-ink-400 hover:text-ink-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Program <span className="num">{PROGRAM_ID.slice(0, 4)}…{PROGRAM_ID.slice(-4)}</span> deployed on Solana devnet
          </a>

          <Canvas tone="dawn" className="mx-auto mt-14 max-w-[1200px] px-4 py-14 sm:px-10 sm:py-20">
            <div className="relative grid w-full items-center gap-6 text-left md:grid-cols-[1fr_420px_1fr]">
              <div className="float-fast order-2 flex justify-center md:order-1 md:justify-end md:pt-40">
                <div className="md:-rotate-[4deg]">
                  <RulesCard />
                </div>
              </div>
              <div className="order-1 md:order-2">
                <RefusedTicket />
              </div>
              <div className="float-slow order-3 flex justify-center md:justify-start md:pt-56">
                <div className="md:rotate-[4deg]">
                  <StreakCard />
                </div>
              </div>
            </div>
          </Canvas>

          <div className="mx-auto mt-8 flex max-w-[900px] flex-wrap items-center justify-center gap-x-10 gap-y-3 text-[15px] font-semibold text-ink-400">
            <span className="text-[12.5px] font-normal">Built with</span>
            {["Solana", "Anchor", "Pyth", "Phantom", "Solflare"].map((b) => (
              <span key={b}>{b}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Meet */}
      <section id="product" className="scroll-mt-20 px-3 py-20 sm:px-4 md:py-28">
        <div className="mx-auto max-w-[1200px]">
          <Canvas tone="sky" className="px-6 py-16 sm:px-14 sm:py-24">
            <h2 className="serif max-w-[18ch] text-left text-[clamp(2.2rem,5.4vw,4.4rem)] leading-[1.04] tracking-[-0.03em] text-[#18181b]">
              Meet <span className="inline-flex translate-y-[0.12em] align-baseline">
                <svg viewBox="0 0 24 24" className="h-[0.9em] w-[0.9em]" aria-hidden>
                  <rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#111111" />
                  <path d="M7 12.5l3.2 3.2L17.5 8" fill="none" stroke="#9aefac" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>{" "}
              Cluesol. The rulebook behind every trade.
            </h2>
          </Canvas>

          <div className="mt-16 grid gap-14 md:mt-20">
            {(
              [
                ["Size by risk", "Choose what you can lose. Cluesol does the rest.", "Enter how much you're willing to lose and where your stop goes. Cluesol works out size, margin, leverage and liquidation with the same integer math the program uses.", <OrderMock key="o" />, "dawn"],
                ["Checked before you sign", "Every rule, simulated against the real program.", "Before you approve anything, the order is simulated against the deployed program. You see which of your six risk controls pass, live, as you type.", <ChecksMock key="c" />, "sky"],
                ["Refused onchain", "Break a rule, and the trade never happens.", "The program runs its 8 checks again when the order lands. The first one that fails aborts the transaction with a named error, and the refusal is recorded on Solana.", <RefusedMock key="r" />, "ember"],
              ] as const
            ).map(([eyebrow, title, body, mock, tone], i) => (
              <div key={title} className={`grid items-center gap-8 md:grid-cols-2 md:gap-14 ${i % 2 ? "md:[&>*:first-child]:order-2" : ""}`}>
                <Canvas tone={tone} className="min-h-[440px] p-8">
                  {mock}
                </Canvas>
                <div>
                  <div className="text-[13px] font-medium text-ink-400">{eyebrow}</div>
                  <h3 className="serif mt-3 text-[clamp(1.8rem,3.4vw,2.6rem)] leading-[1.08] tracking-[-0.025em]">{title}</h3>
                  <p className="mt-4 max-w-[46ch] text-[16px] leading-relaxed text-ink-300">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 px-3 sm:px-4">
        <div className="mx-auto max-w-[1360px] rounded-[32px] bg-ink-950 px-5 py-20 sm:px-10 md:py-24">
          <div className="mx-auto max-w-[1200px]">
            <h2 className="serif max-w-[18ch] text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.05] tracking-[-0.03em]">Set it once. It holds every time.</h2>
            <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-ink-800 bg-ink-900 p-6">
                  <span className={`num flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-semibold ${i === 3 ? "bg-loss/12 text-loss" : "bg-ink-850 text-ink-100"}`}>{i + 1}</span>
                  <h3 className="mt-6 text-[16px] font-semibold leading-snug">{s.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-400">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Risk controls */}
      <section id="controls" className="scroll-mt-20 px-3 py-20 sm:px-4 md:py-28">
        <div className="mx-auto max-w-[1200px]">
          <h2 className="serif max-w-[20ch] text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.05] tracking-[-0.03em]">Six risk controls between you and a bad trade.</h2>
          <p className="mt-5 max-w-[62ch] text-[16px] leading-relaxed text-ink-300">
            You set them once, as seven settings in your profile (the cooldown has two: streak length and duration). Each control is enforced by a check in the program with its own error code. The figures use the Balanced preset: $10 per trade, 5× leverage, $30 a day, 30 minutes after two losses.
          </p>
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CONTROLS.map((c) => (
              <article key={c.title} className="flex flex-col rounded-2xl border border-ink-800 bg-ink-900 p-6">
                <div className="flex min-h-[78px] flex-col justify-center rounded-xl bg-ink-950 p-4">{c.visual}</div>
                <h3 className="mt-6 text-[16px] font-semibold">{c.title}</h3>
                <p className="mt-2 flex-1 text-[14px] leading-relaxed text-ink-400">{c.body}</p>
                <div className="num mt-4 text-[11.5px] text-ink-400">
                  Refused with <span className="text-loss">{c.code}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Onchain */}
      <section id="onchain" className="scroll-mt-20 px-3 sm:px-4">
        <div className="mx-auto max-w-[1360px] rounded-[32px] bg-ink-950 px-5 py-20 sm:px-10 md:py-24">
          <div className="mx-auto grid max-w-[1200px] gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-start">
            <div>
              <h2 className="serif text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.05] tracking-[-0.03em]">The website previews. The program decides.</h2>
              <p className="mt-5 max-w-[52ch] text-[16px] leading-relaxed text-ink-300">
                Opening a position is a Solana transaction to the Cluesol program. Before any position account is created, it runs 8 checks against your stored profile: one for each of your six risk controls, plus two that make sure the order itself is valid.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {[
                  ["One profile per wallet", "Rules, streak, cooldown and daily loss live in an account derived from your wallet. It can't be closed or re-created."],
                  ["Tighten now, loosen later", "Stricter rules apply immediately. Looser rules wait behind a timelock, so you can't raise limits mid-tilt."],
                  ["Refusals leave a record", "With recording on, a refused order lands onchain as a failed transaction with its error code."],
                  ["Stops at the onchain price", "A keeper executes stop-loss and take-profit at the stored market price. Gaps can still lose more than planned."],
                ].map(([t, b]) => (
                  <div key={t} className="rounded-2xl border border-ink-800 bg-ink-900 p-5">
                    <div className="text-[15px] font-semibold">{t}</div>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-400">{b}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-ink-800 bg-ink-900 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[14px] font-semibold">What happens when you press Place order</span>
                <a href={EXPLORER} target="_blank" rel="noreferrer" className="num text-[11.5px] text-ink-400 underline decoration-ink-600 underline-offset-4 hover:text-ink-100">
                  {PROGRAM_ID.slice(0, 6)}…{PROGRAM_ID.slice(-6)}
                </a>
              </div>
              <p className="mt-4 text-[12.5px] text-ink-400">validate_trade runs the same checks before you sign. Then open_position checks protocol guards (not paused, market active, price fresh, your slippage limit), then these 8, in order:</p>
              <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {CHECKS.map((c, i) => (
                  <li key={c.name} className="flex items-center gap-2 rounded-lg border border-ink-800 bg-ink-950 px-2.5 py-1.5 text-[12px] text-ink-300">
                    <span className="num w-4 text-ink-400">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      {c.name}
                      {!c.control && <span className="text-ink-400"> (order validity)</span>}
                    </span>
                    <span className="num shrink-0 text-[11px] text-ink-400">{c.codes}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[12px] text-ink-400">Last, your free collateral must cover margin plus the opening fee.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-600/30 bg-emerald-500/10 p-3">
                  <div className="text-[12.5px] font-semibold text-emerald-glow">All pass</div>
                  <p className="mt-1 text-[12px] leading-snug text-ink-400">Position opens and its risk counts toward today&apos;s limit.</p>
                </div>
                <div className="rounded-xl border border-loss/30 bg-loss/[0.06] p-3">
                  <div className="text-[12.5px] font-semibold text-loss">First failure</div>
                  <p className="mt-1 text-[12px] leading-snug text-ink-400">The transaction fails with that check&apos;s error code. No position, no margin taken.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 px-3 py-20 sm:px-4 md:py-28">
        <div className="mx-auto grid max-w-[1200px] gap-10 md:grid-cols-[0.8fr_1.2fr]">
          <h2 className="serif text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.05] tracking-[-0.03em]">You have questions. Here are straight answers.</h2>
          <div className="divide-y divide-ink-800 border-y border-ink-800">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium">
                  {q}
                  <span className="text-[20px] leading-none text-ink-400 transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-[60ch] text-[14.5px] leading-relaxed text-ink-400">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-3 pb-4 sm:px-4">
        <div className="mx-auto max-w-[1360px] overflow-hidden rounded-[32px] bg-ink-950 px-6 pt-16 sm:px-14 sm:pt-20">
          <div className="mx-auto grid max-w-[1200px] items-end gap-10 md:grid-cols-2">
            <div className="pb-16">
              <h2 className="serif max-w-[16ch] text-[clamp(2.2rem,5vw,4rem)] leading-[1.04] tracking-[-0.03em]">Write your rules down. Let the chain hold you to them.</h2>
              <p className="mt-5 max-w-[44ch] text-[16px] leading-relaxed text-ink-300">Connect a wallet, pick a preset, and your first rule-checked trade is a few clicks away. Devnet only, with test USDC.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/connect" className="inline-flex h-12 items-center rounded-xl bg-deep px-6 text-[15px] font-medium text-deep-text hover:opacity-90">
                  Launch Cluesol
                </Link>
                <Link href="/policy" className="inline-flex h-12 items-center rounded-xl border border-ink-700 bg-ink-900 px-6 text-[15px] font-medium hover:bg-ink-850">
                  Set your trading rules
                </Link>
              </div>
            </div>
            <Canvas tone="ember" className="min-h-[380px] rounded-b-none p-8">
              <RefusedMock />
            </Canvas>
          </div>
        </div>
      </section>

      <footer>
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 py-10 md:flex-row md:items-start md:justify-between">
          <Logo />
          <p className="max-w-[70ch] text-[12.5px] leading-relaxed text-ink-400">
            Devnet MVP with test USDC. Trades settle against a house pool in Cluesol&apos;s own engine, not an external perp exchange. Stop-losses are triggers executed by a keeper at the onchain price, so gaps and delays can lose more than planned.
          </p>
        </div>
      </footer>
    </div>
  );
}
