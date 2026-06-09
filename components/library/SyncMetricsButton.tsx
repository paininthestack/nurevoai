"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SyncMetricsButton({ unsyncedCount }: { unsyncedCount: number }) {
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const router = useRouter();

  async function sync() {
    setSyncing(true);
    setResult(null);
    try {
      const res = await fetch("/api/sync-metrics", { method: "POST" });
      if (!res.ok) {
        const msg = await res.text();
        setResult(`Failed: ${msg}`);
        return;
      }
      const data = await res.json();
      setResult(
        data.synced > 0
          ? `Synced ${data.synced} post${data.synced !== 1 ? "s" : ""}`
          : "LinkedIn doesn't expose engagement data via the public API — rate posts manually below instead",
      );
      router.refresh(); // re-render the server component with fresh data
    } catch {
      setResult("Network error — try again");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {result && (
        <span className="text-[10px] text-dim">{result}</span>
      )}
      <button
        onClick={sync}
        disabled={syncing}
        className="flex items-center gap-1.5 text-xs text-dim hover:text-violet disabled:opacity-50 transition-colors font-medium"
        title={unsyncedCount > 0 ? `${unsyncedCount} posts missing metrics` : "Refresh metrics from LinkedIn"}
      >
        <span className={syncing ? "animate-spin inline-block" : ""}>↺</span>
        {syncing ? "Syncing…" : unsyncedCount > 0 ? `Sync metrics (${unsyncedCount})` : "Sync metrics"}
      </button>
    </div>
  );
}
