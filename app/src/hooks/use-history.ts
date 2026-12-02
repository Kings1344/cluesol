"use client";

import { useEffect, useState } from "react";
import type { HistoryEvent } from "@cluesol/sdk";
import { useCluesol } from "./use-cluesol";

export function useHistory() {
  const { reader, wallet, profile } = useCluesol();
  const [events, setEvents] = useState<HistoryEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trades = profile?.totalTrades ?? 0;
  const opened = profile?.nextPositionId ?? 0n;
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!reader || !wallet) return;
    let cancelled = false;
    setLoading(true);
    reader
      .fetchHistory(wallet, 100)
      .then((e) => !cancelled && (setEvents(e), setError(null)))
      .catch((e) => !cancelled && setError((e as Error).message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // refetch whenever a trade opens or closes
  }, [reader, wallet, trades, opened, nonce]);

  return { events, loading, error, reload: () => setNonce((x) => x + 1) };
}
