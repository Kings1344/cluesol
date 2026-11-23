"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { CheckCircle2, Circle } from "lucide-react";
import { Card } from "@/components/ui";
import { useCluesol } from "@/hooks/use-cluesol";
import { useCluster } from "@/lib/cluster";
import { fmtUsd, shortKey } from "@/lib/utils";

export default function ConnectPage() {
  const { connected, publicKey, wallet } = useWallet();
  const { profile, walletUsdc, walletSol, status } = useCluesol();
  const { cluster } = useCluster();
  const router = useRouter();

  useEffect(() => {
    if (connected && status === "ok") {
      const t = setTimeout(() => router.push(profile ? "/trade" : "/policy"), 1200);
      return () => clearTimeout(t);
    }
  }, [connected, profile, status, router]);

  const steps = [
    { done: connected, label: "Connect a Solana wallet", detail: connected && publicKey ? `${wallet?.adapter.name} · ${shortKey(publicKey.toBase58())}` : "Phantom, Solflare, Backpack…" },
    { done: walletSol > 0, label: `Devnet SOL for fees`, detail: connected ? `${walletSol.toFixed(3)} SOL` : "solana airdrop / faucet.solana.com" },
    { done: walletUsdc > 0n, label: "Devnet USDC collateral", detail: connected ? `${fmtUsd(walletUsdc)} in wallet · faucet.circle.com` : "faucet.circle.com" },
    { done: !!profile, label: "Create your trading rules", detail: profile ? "Policy active" : "Next step" },
  ];

  return (
    <div className="mx-auto max-w-md py-10">
      <Card className="p-6">
        <h1 className="text-xl font-semibold text-ink-100">Connect to Cluesol</h1>
        <p className="mt-1 text-sm text-ink-400">You&apos;re on {cluster.name}. Your rules are tied to this wallet and can&apos;t be reset by reconnecting.</p>
        <div className="mt-6">
          <WalletMultiButton />
        </div>
        <ul className="mt-6 space-y-3">
          {steps.map((s) => (
            <li key={s.label} className="flex items-start gap-3">
              {s.done ? <CheckCircle2 size={18} className="mt-0.5 text-emerald-glow" /> : <Circle size={18} className="mt-0.5 text-ink-600" />}
              <div>
                <div className="text-sm font-medium text-ink-100">{s.label}</div>
                <div className="text-xs text-ink-400">{s.detail}</div>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
