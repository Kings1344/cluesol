"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnchorProvider } from "@coral-xyz/anchor";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { Keypair, type PublicKey } from "@solana/web3.js";
import {
  CluesolClient,
  type ConfigView,
  type MarketView,
  type PositionView,
  type ProfileView,
} from "@cluesol/sdk";
import { useCluster } from "@/lib/cluster";

interface CluesolData {
  client: CluesolClient | null;
  /** read-only client usable without a wallet (markets, prices) */
  reader: CluesolClient | null;
  wallet: PublicKey | null;
  config: ConfigView | null;
  markets: MarketView[];
  profile: ProfileView | null;
  positions: PositionView[];
  walletUsdc: bigint;
  walletSol: number;
  loading: boolean;
  /** program missing / not initialized / RPC error */
  status: "ok" | "no-program-id" | "not-initialized" | "rpc-error" | "loading";
  error: string | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<CluesolData | null>(null);

const readOnlyWallet = (pk: PublicKey) => ({
  publicKey: pk,
  signTransaction: async () => {
    throw new Error("read-only");
  },
  signAllTransactions: async () => {
    throw new Error("read-only");
  },
});

export function CluesolProvider({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const anchorWallet = useAnchorWallet();
  const { cluster } = useCluster();

  const client = useMemo(() => {
    if (!anchorWallet || !cluster.programId) return null;
    return new CluesolClient(new AnchorProvider(connection, anchorWallet, { commitment: "confirmed" }), cluster.programId);
  }, [anchorWallet, connection, cluster.programId]);

  const reader = useMemo(() => {
    if (!cluster.programId) return null;
    const dummy = readOnlyWallet(Keypair.generate().publicKey) as any;
    return new CluesolClient(new AnchorProvider(connection, dummy, { commitment: "confirmed" }), cluster.programId);
  }, [connection, cluster.programId]);

  const [state, setState] = useState<Omit<CluesolData, "client" | "reader" | "refresh" | "wallet">>({
    config: null,
    markets: [],
    profile: null,
    positions: [],
    walletUsdc: 0n,
    walletSol: 0,
    loading: true,
    status: "loading",
    error: null,
  });
  const inflight = useRef(false);

  const refresh = useCallback(async () => {
    if (!cluster.programId) {
      setState((s) => ({ ...s, loading: false, status: "no-program-id" }));
      return;
    }
    if (!reader || inflight.current) return;
    inflight.current = true;
    try {
      const config = await reader.fetchConfig();
      if (!config) {
        setState((s) => ({ ...s, config: null, loading: false, status: "not-initialized", error: null }));
        return;
      }
      const owner = anchorWallet?.publicKey;
      const [markets, profile, positions, walletUsdc, lamports] = await Promise.all([
        reader.fetchMarkets(),
        owner ? reader.fetchProfile(owner) : Promise.resolve(null),
        owner ? reader.fetchPositions(owner) : Promise.resolve([]),
        owner ? reader.collateralBalance(owner, config.collateralMint) : Promise.resolve(0n),
        owner ? connection.getBalance(owner) : Promise.resolve(0),
      ]);
      setState({ config, markets, profile, positions, walletUsdc, walletSol: lamports / 1e9, loading: false, status: "ok", error: null });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, status: "rpc-error", error: (e as Error).message }));
    } finally {
      inflight.current = false;
    }
  }, [reader, anchorWallet?.publicKey, connection, cluster.programId]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5_000);
    return () => clearInterval(t);
  }, [refresh]);

  const value = useMemo<CluesolData>(
    () => ({ ...state, client, reader, wallet: anchorWallet?.publicKey ?? null, refresh }),
    [state, client, reader, anchorWallet?.publicKey, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCluesol() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCluesol outside CluesolProvider");
  return v;
}

/** Unix seconds, ticking every second (for cooldown timers and price age). */
export function useNow(intervalMs = 1_000) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
