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
      <Link href="/policy" className="hidden items-center gap-1.5 rounded-md border border-warn/30 bg-warn/10 px-2.5 py-1.5 text-[12px] font-semibold text-warn sm:inline-flex">
        <span className="h-1.5 w-1.5 rounded-full bg-warn" /> No rules set
      </Link>
    );
  const cd = Number(profile.state.cooldownUntil) - now;
  if (cd > 0)
    return (
      <span className="hidden items-center gap-1.5 rounded-md border border-loss/30 bg-loss/10 px-2.5 py-1.5 text-[12px] font-semibold text-loss sm:inline-flex">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-loss" /> Cooldown <span className="num">{fmtDuration(cd)}</span>
      </span>
    );
  return (
    <span className="hidden items-center gap-1.5 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[12px] font-semibold text-emerald-glow sm:inline-flex">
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
    <div className="min-h-screen md:pl-[60px]">
      {/* Desktop icon rail */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[60px] flex-col items-center border-r border-ink-800 bg-ink-950 py-3 md:flex">
        <Link href="/" aria-label="Cluesol home" className="mb-4">
          <Logo compact />
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map((n) => {
            const active = path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-label={n.label}
                title={n.label}
                className={cn(
                  "group relative flex h-10 w-10 items-center justify-center rounded-md transition-colors",
                  active ? "bg-ink-800 text-emerald-glow" : "text-ink-400 hover:bg-ink-850 hover:text-ink-100",
                )}
              >
                {active && <span className="absolute -left-[10px] h-5 w-[3px] rounded-r bg-emerald-500" />}
                <n.icon size={18} />
              </Link>
            );
          })}
        </nav>
      </aside>

      <header className="sticky top-0 z-30 border-b border-ink-800 bg-ink-950/95 backdrop-blur">
        <div className="flex h-12 items-center gap-3 px-3 sm:px-4">
          <Link href="/" className="md:hidden">
            <Logo />
          </Link>
          <span className="hidden text-[13px] font-semibold text-ink-100 md:inline">{NAV.find((n) => path.startsWith(n.href))?.label ?? "Cluesol"}</span>
          <div className="ml-auto flex items-center gap-2">
            <RiskStatus />
            <select
              aria-label="Network"
              value={cluster.name}
              onChange={(e) => setCluster(e.target.value as ClusterName)}
              className="h-[34px] rounded-md border border-ink-700 bg-ink-900 px-2 text-[12px] font-medium text-ink-300 outline-none"
            >
              <option value="devnet">Devnet</option>
              <option value="localnet">Localnet</option>
            </select>
            <WalletMultiButton />
          </div>
        </div>
      </header>
      <ProgramStatusBanner />
      <main className="mx-auto max-w-[1600px] px-2 pb-24 pt-2 sm:px-3 md:pb-6">{mounted ? children : <div className="py-24 text-center text-[13px] text-ink-400">Loading…</div>}</main>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-ink-800 bg-ink-950/95 backdrop-blur md:hidden">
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
