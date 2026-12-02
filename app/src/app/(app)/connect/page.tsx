"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { CheckCircle2, Circle } from "lucide-react";
import { Card } from "@/components/ui";
import { useCluesol } from "@/hooks/use-cluesol";
import { useCluster } from "@/lib/cluster";
import { fmtUsd, shortKey } from "@/lib/utils";

export default function ConnectPage() {
  const { connected, connecting, publicKey, wallet, disconnect, select } = useWallet();
  const { setVisible } = useWalletModal();
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!connecting) return setStuck(false);
    const t = setTimeout(() => setStuck(true), 8000);
    return () => clearTimeout(t);
  }, [connecting]);
  const resetConnection = async () => {
    try {
      await disconnect();
    } catch {
      /* already disconnected */
    }
    select(null);
    try {
      localStorage.removeItem("walletName");
    } catch {
      /* storage blocked */
    }
    setStuck(false);
    setVisible(true);
  };
  const { profile, walletUsdc, walletSol, status, config } = useCluesol();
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
    {
      done: walletUsdc > 0n,
      label: "Cluesol test USDC collateral",
      detail: connected ? `${fmtUsd(walletUsdc)} in wallet` : config ? `Devnet test token, mint ${shortKey(config.collateralMint.toBase58())}. Ask the Cluesol team to send some.` : "Devnet test token. Ask the Cluesol team to send some.",
    },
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
        {stuck && (
          <div className="mt-4 rounded-md border border-warn/30 bg-warn/10 p-3 text-[12.5px] text-ink-300">
            <p>
              Still connecting. Open your wallet extension: it may be locked or waiting for you to approve. Make sure it&apos;s on Devnet.
            </p>
            <button onClick={resetConnection} className="mt-2 rounded-md border border-ink-600 px-3 py-1.5 text-[12.5px] font-semibold text-ink-100 hover:bg-ink-800">
              Reset and choose wallet again
            </button>
          </div>
        )}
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
