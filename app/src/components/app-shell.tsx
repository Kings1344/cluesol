"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Activity, BarChart3, CandlestickChart, History, Layers, Settings, ShieldCheck } from "lucide-react";
import { Logo } from "./logo";
import { useCluster, type ClusterName } from "@/lib/cluster";
import { useCluesol, useNow } from "@/hooks/use-cluesol";
import { cn, fmtDuration, fmtUsd } from "@/lib/utils";
import { ProgramStatusBanner } from "./program-status";

const NAV = [
  { href: "/trade", label: "Trade", icon: CandlestickChart },
  { href: "/positions", label: "Positions", icon: Layers },
  { href: "/history", label: "History", icon: History },
  { href: "/analytics", label: "Risk", icon: BarChart3 },
  { href: "/policy", label: "Rules", icon: ShieldCheck },
  { href: "/settings", label: "Account", icon: Settings },
];

function RiskPill() {
  const { profile } = useCluesol();
  const now = useNow();
  if (!profile) return null;
  const cd = Number(profile.state.cooldownUntil) - now;
  if (cd > 0)
    return (
      <span className="hidden items-center gap-1.5 rounded-md bg-loss/12 px-2 py-1 text-xs font-semibold text-loss sm:inline-flex">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-loss" /> Cooldown {fmtDuration(cd)}
      </span>
    );
  return (
    <span className="hidden items-center gap-1.5 rounded-md bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-glow sm:inline-flex">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Policy active · {fmtUsd(profile.freeCollateral)} free
    </span>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { cluster, setCluster } = useCluster();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-ink-700 bg-ink-950/90 backdrop-blur">
        <div className="flex h-14 items-center gap-4 px-4">
          <Link href="/" className="shrink-0">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
                  path.startsWith(n.href) ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-100",
                )}
              >
                <n.icon size={14} />
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <RiskPill />
            <select
              aria-label="Cluster"
              value={cluster.name}
              onChange={(e) => setCluster(e.target.value as ClusterName)}
              className="h-9 rounded-lg border border-ink-700 bg-ink-850 px-2 text-xs font-medium text-ink-300 outline-none"
            >
              <option value="devnet">Devnet</option>
              <option value="localnet">Localnet</option>
            </select>
            <WalletMultiButton />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-ink-800 px-2 py-1.5 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cn("flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs", path.startsWith(n.href) ? "bg-ink-800 text-ink-100" : "text-ink-400")}>
              <n.icon size={13} />
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <ProgramStatusBanner />
      <main className="mx-auto max-w-[1440px] px-3 py-4 sm:px-4">{children}</main>
      <footer className="border-t border-ink-800 px-4 py-3 text-[11px] text-ink-400">
        <Activity size={11} className="mr-1 inline" />
        Devnet MVP. Executions use Cluesol&apos;s native devnet engine (house-pool counterparty), not an external perp DEX. No real funds.
      </footer>
    </div>
  );
}
