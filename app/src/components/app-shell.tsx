"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { BarChart3, CandlestickChart, History, Layers, Settings, ShieldCheck } from "lucide-react";
import { Logo } from "./logo";
import { useCluster, type ClusterName } from "@/lib/cluster";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { cn, fmtDuration, fmtUsd } from "@/lib/utils";
import { ProgramStatusBanner } from "./program-status";
import { ThemeToggle } from "@/lib/theme";

const NAV = [
  { href: "/trade", label: "Trade", icon: CandlestickChart },
  { href: "/analytics", label: "Risk", icon: BarChart3 },
  { href: "/positions", label: "Portfolio", icon: Layers },
  { href: "/history", label: "History", icon: History },
  { href: "/policy", label: "Rules", icon: ShieldCheck },
  { href: "/settings", label: "Account", icon: Settings },
];

function RiskStatus() {
  const { profile, wallet } = useCluesol();
  const now = useNow();
  if (!wallet) return null;
  if (!profile)
    return (
      <Link href="/policy" className="hidden items-center gap-1.5 rounded-full border border-warn/30 bg-warn/10 px-2.5 py-1.5 text-[12px] font-semibold text-warn sm:inline-flex">
        <span className="h-1.5 w-1.5 rounded-full bg-warn" /> No rules set
      </Link>
    );
  const cd = Number(profile.state.cooldownUntil) - now;
  if (cd > 0)
    return (
      <span className="hidden items-center gap-1.5 rounded-full border border-loss/30 bg-loss/10 px-2.5 py-1.5 text-[12px] font-semibold text-loss sm:inline-flex">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-loss" /> Cooldown <span className="num">{fmtDuration(cd)}</span>
      </span>
    );
  return (
    <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[12px] font-semibold text-emerald-glow sm:inline-flex">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Rules enforced <span className="num font-normal text-ink-300">{fmtUsd(profile.freeCollateral)} free</span>
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { cluster, setCluster } = useCluster();
  // Wallet and chain data exist only in the browser; skip server prerendering of app screens.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-3 sm:px-4">
          <Link href="/" aria-label="Cluesol home" className="shrink-0">
            <Logo />
          </Link>
          <nav aria-label="Main" className="mx-auto hidden items-center gap-0.5 rounded-full border border-ink-800 bg-ink-900/80 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:flex">
            {NAV.map((n) => {
              const active = path.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors",
                    active ? "bg-deep text-deep-text" : "text-ink-300 hover:bg-ink-850 hover:text-ink-100",
                  )}
                >
                  <n.icon size={14} />
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <RiskStatus />
            <select
              aria-label="Network"
              value={cluster.name}
              onChange={(e) => setCluster(e.target.value as ClusterName)}
              className="hidden h-9 rounded-full border border-ink-700 bg-ink-900 px-3 text-[12px] font-medium text-ink-300 outline-none sm:block"
            >
              <option value="devnet">Devnet</option>
              <option value="localnet">Localnet</option>
            </select>
            <ThemeToggle />
            <WalletMultiButton />
          </div>
        </div>
      </header>
      <ProgramStatusBanner />
      <main className="mx-auto max-w-[1600px] px-2 pb-24 pt-3 sm:px-4 lg:pb-8">{mounted ? children : <div className="py-24 text-center text-[13px] text-ink-400">Loading…</div>}</main>

      {/* Mobile tab bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-ink-800 bg-ink-950/95 backdrop-blur lg:hidden">
        {NAV.map((n) => {
          const active = path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium", active ? "text-emerald-glow" : "text-ink-400")}>
              <n.icon size={18} />
              {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
