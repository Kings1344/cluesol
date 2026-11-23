"use client";

import { useCallback, useState } from "react";
import { parseCluesolError, type ParsedCluesolError } from "@cluesol/sdk";
import { useCluesol } from "./use-cluesol";

export type TxState =
  | { kind: "idle" }
  | { kind: "pending"; label: string }
  | { kind: "success"; label: string; signature?: string }
  | { kind: "error"; label: string; error: ParsedCluesolError };

export function useTx() {
  const { refresh } = useCluesol();
  const [state, setState] = useState<TxState>({ kind: "idle" });
  const run = useCallback(
    async <T,>(label: string, fn: () => Promise<T>, sigOf?: (r: T) => string | undefined) => {
      setState({ kind: "pending", label });
      try {
        const r = await fn();
        setState({ kind: "success", label, signature: sigOf ? sigOf(r) : typeof r === "string" ? r : undefined });
        await refresh();
        return r;
      } catch (e) {
        setState({ kind: "error", label, error: parseCluesolError(e) });
        await refresh();
        return undefined;
      }
    },
    [refresh],
  );
  return { state, run, reset: () => setState({ kind: "idle" }) };
}
