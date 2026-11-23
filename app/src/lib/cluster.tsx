"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { PublicKey } from "@solana/web3.js";
import { DEVNET_USDC_MINT } from "@cluesol/sdk";

export type ClusterName = "devnet" | "localnet";

export interface ClusterInfo {
  name: ClusterName;
  endpoint: string;
  programId: PublicKey | null;
  collateralMint: PublicKey;
  explorer: (path: string) => string;
}

const env = {
  devnet: process.env.NEXT_PUBLIC_DEVNET_RPC_URL || "https://api.devnet.solana.com",
  localnet: process.env.NEXT_PUBLIC_LOCALNET_RPC_URL || "http://127.0.0.1:8899",
};

function parseKey(s?: string): PublicKey | null {
  try {
    return s ? new PublicKey(s) : null;
  } catch {
    return null;
  }
}

export function clusterInfo(name: ClusterName): ClusterInfo {
  const endpoint = env[name];
  const q = name === "devnet" ? "?cluster=devnet" : `?cluster=custom&customUrl=${encodeURIComponent(endpoint)}`;
  return {
    name,
    endpoint,
    programId: parseKey(process.env.NEXT_PUBLIC_CLUESOL_PROGRAM_ID),
    collateralMint: parseKey(process.env.NEXT_PUBLIC_COLLATERAL_MINT) ?? DEVNET_USDC_MINT,
    explorer: (path) => `https://explorer.solana.com/${path}${q}`,
  };
}

const Ctx = createContext<{ cluster: ClusterInfo; setCluster: (c: ClusterName) => void } | null>(null);

export function ClusterProvider({ children }: { children: ReactNode }) {
  const initial = (process.env.NEXT_PUBLIC_SOLANA_CLUSTER as ClusterName) || "devnet";
  const [name, setName] = useState<ClusterName>(initial);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("cluesol.cluster") as ClusterName | null;
      if (saved === "devnet" || saved === "localnet") setName(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);
  const value = useMemo(
    () => ({
      cluster: clusterInfo(name),
      setCluster: (c: ClusterName) => {
        setName(c);
        try {
          localStorage.setItem("cluesol.cluster", c);
        } catch {
          /* ignore */
        }
      },
    }),
    [name],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCluster() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCluster outside ClusterProvider");
  return v;
}
