"use client";

import { useMemo, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import "@solana/wallet-adapter-react-ui/styles.css";
import { ClusterProvider, useCluster } from "@/lib/cluster";
import { CluesolProvider } from "@/hooks/use-cluesol";

function WalletLayer({ children }: { children: ReactNode }) {
  const { cluster } = useCluster();
  // Phantom, Backpack and other Wallet Standard wallets are detected automatically;
  // Solflare's adapter adds its web/mobile flow when the extension is absent.
  const wallets = useMemo(() => [new SolflareWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint={cluster.endpoint} config={{ commitment: "confirmed" }} key={cluster.endpoint}>
      <WalletProvider wallets={wallets} autoConnect onError={(e) => console.warn("[wallet]", e?.name, e?.message)}>
        <WalletModalProvider>
          <CluesolProvider>{children}</CluesolProvider>
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ClusterProvider>
      <WalletLayer>{children}</WalletLayer>
    </ClusterProvider>
  );
}
