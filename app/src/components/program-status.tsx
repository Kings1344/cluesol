"use client";

import { useCluesol } from "@/hooks/use-cluesol";
import { useCluster } from "@/lib/cluster";

export function ProgramStatusBanner() {
  const { status, error } = useCluesol();
  const { cluster } = useCluster();
  if (status === "ok" || status === "loading") return null;
  const msg =
    status === "no-program-id"
      ? "NEXT_PUBLIC_CLUESOL_PROGRAM_ID is not set. Deploy the program and add its id to app/.env.local."
      : status === "not-initialized"
        ? `The Cluesol program at ${cluster.programId?.toBase58()} has no config on ${cluster.name}. Run \`pnpm init:devnet\`.`
        : `RPC error on ${cluster.name}: ${error}`;
  return <div className="border-b border-warn/30 bg-warn/10 px-4 py-2 text-xs text-warn">{msg}</div>;
}
