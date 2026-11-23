"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { ExternalLink } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Segmented } from "@/components/ui";
import { TxFeedback } from "@/components/tx-feedback";
import { useCluesol } from "@/hooks/use-cluesol";
import { useTx } from "@/hooks/use-tx";
import { useCluster, type ClusterName } from "@/lib/cluster";
import { fmtDuration, fmtUsd, parseUsd } from "@/lib/utils";

function KV({ k, v, href }: { k: string; v: string; href?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-ink-800 py-2 text-sm last:border-0">
      <span className="text-ink-400">{k}</span>
      <span className="num flex min-w-0 items-center gap-1 truncate text-ink-100">
        <span className="truncate">{v}</span>
        {href && (
          <a href={href} target="_blank" rel="noreferrer" className="text-ink-400 hover:text-ink-100">
            <ExternalLink size={12} />
          </a>
        )}
      </span>
    </div>
  );
}

export default function SettingsPage() {
  const { client, profile, config, walletUsdc, walletSol, wallet } = useCluesol();
  const { disconnect, wallet: w } = useWallet();
  const { cluster, setCluster } = useCluster();
  const { state, run, reset } = useTx();
  const [amount, setAmount] = useState("100");
  const amt = parseUsd(amount);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Collateral" subtitle="USDC held by the Cluesol vault PDA, tracked on your profile" />
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-xs text-ink-400">Wallet USDC</div>
              <div className="num mt-1 text-ink-100">{fmtUsd(walletUsdc)}</div>
            </div>
            <div>
              <div className="text-xs text-ink-400">Free in Cluesol</div>
              <div className="num mt-1 text-ink-100">{fmtUsd(profile?.freeCollateral ?? 0n)}</div>
            </div>
            <div>
              <div className="text-xs text-ink-400">Locked as margin</div>
              <div className="num mt-1 text-ink-100">{fmtUsd(profile?.lockedCollateral ?? 0n)}</div>
            </div>
          </div>
          <Field label="Amount">
            <Input prefix="$" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} suffix="USDC" />
          </Field>
          <div className="flex gap-2">
            <Button disabled={!client || !profile || amt <= 0n || amt > walletUsdc} onClick={() => client && run("Deposit", () => client.deposit(amt))}>
              Deposit
            </Button>
            <Button variant="secondary" disabled={!client || !profile || amt <= 0n || amt > (profile?.freeCollateral ?? 0n)} onClick={() => client && run("Withdraw", () => client.withdraw(amt))}>
              Withdraw
            </Button>
          </div>
          {!profile && wallet && <p className="text-xs text-ink-400">Create your risk profile before depositing.</p>}
          <p className="text-xs text-ink-400">
            Need devnet USDC? Use{" "}
            <a className="text-emerald-glow" href="https://faucet.circle.com" target="_blank" rel="noreferrer">
              faucet.circle.com
            </a>{" "}
            (Solana Devnet). Withdrawing free collateral is always allowed, including during cooldown.
          </p>
          <TxFeedback state={state} onClose={reset} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Network & account" />
        <div className="space-y-4 p-4">
          <Segmented<ClusterName>
            value={cluster.name}
            onChange={setCluster}
            options={[
              { value: "devnet", label: "Devnet" },
              { value: "localnet", label: "Localnet" },
            ]}
          />
          <div>
            <KV k="Wallet" v={wallet?.toBase58() ?? "not connected"} href={wallet ? cluster.explorer(`address/${wallet.toBase58()}`) : undefined} />
            <KV k="Wallet app" v={w?.adapter.name ?? "—"} />
            <KV k="SOL balance" v={`${walletSol.toFixed(4)} SOL`} />
            <KV k="RPC" v={cluster.endpoint} />
            <KV k="Program" v={cluster.programId?.toBase58() ?? "not configured"} href={cluster.programId ? cluster.explorer(`address/${cluster.programId.toBase58()}`) : undefined} />
            <KV k="Risk profile PDA" v={profile?.address.toBase58() ?? "—"} href={profile ? cluster.explorer(`address/${profile.address.toBase58()}`) : undefined} />
            <KV k="Collateral mint" v={config?.collateralMint.toBase58() ?? cluster.collateralMint.toBase58()} />
            <KV k="Policy timelock" v={config ? fmtDuration(config.policyTimelockSecs) : "—"} />
            <KV k="Profile created" v={profile ? new Date(profile.createdAt * 1000).toLocaleString() : "—"} />
          </div>
          {wallet && (
            <Button variant="outline" onClick={() => disconnect()}>
              Disconnect wallet
            </Button>
          )}
          <p className="text-xs text-ink-400">Disconnecting or switching frontends does not reset your loss streak, cooldown or daily PnL — they live in your profile account.</p>
        </div>
      </Card>
    </div>
  );
}
