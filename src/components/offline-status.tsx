"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Cloud,
  CloudOff,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import {
  getOfflineQueueSummary,
  saveOfflineIdentity,
} from "@/lib/offline/database";
import { synchronizePendingTransactions } from "@/lib/offline/sync";

type EmployeeRole = "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER";

type OfflineStatusProps = {
  userId: string;
  name: string;
  role: EmployeeRole;
};

type QueueSummary = {
  pending: number;
  syncing: number;
  synced: number;
  conflicts: number;
  failed: number;
};

const emptySummary: QueueSummary = {
  pending: 0,
  syncing: 0,
  synced: 0,
  conflicts: 0,
  failed: 0,
};

export default function OfflineStatus({
  userId,
  name,
  role,
}: OfflineStatusProps) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<QueueSummary>(emptySummary);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");

  const syncingRef = useRef(false);

  const canSync =
    role === "ADMIN" || role === "MANAGER" || role === "CASHIER";

  const refreshSummary = useCallback(async () => {
    try {
      const nextSummary = await getOfflineQueueSummary(userId);
      setSummary(nextSummary);
    } catch {
      setMessage("Local offline storage is unavailable.");
    }
  }, [userId]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || !canSync || syncingRef.current) return;

    syncingRef.current = true;
    setSyncing(true);
    setMessage("");

    try {
      await saveOfflineIdentity({
        userId,
        name,
        role: role as "ADMIN" | "MANAGER" | "CASHIER",
      });

      const result = await synchronizePendingTransactions(userId);

      if (result.conflicts > 0) {
        setMessage(`${result.conflicts} transaction(s) need review.`);
      } else if (result.failed > 0) {
        setMessage(`${result.failed} transaction(s) could not sync.`);
      } else if (result.synced > 0) {
        setMessage(`${result.synced} transaction(s) synchronized.`);
      } else {
        setMessage("There are no transactions to synchronize.");
      }
    } catch {
      setMessage("Synchronization could not be completed.");
    } finally {
      syncingRef.current = false;
      setSyncing(false);
      await refreshSummary();
    }
  }, [canSync, name, refreshSummary, role, userId]);

  useEffect(() => {
    let mounted = true;

    const handleOnline = () => {
      setOnline(true);
      void Promise.resolve().then(() => syncNow());
    };

    const handleOffline = () => {
      setOnline(false);
    };

    const handleQueueChange = () => {
      void Promise.resolve().then(() => refreshSummary());
    };

    void Promise.resolve().then(() => refreshSummary());

    if (canSync) {
      void saveOfflineIdentity({
        userId,
        name,
        role: role as "ADMIN" | "MANAGER" | "CASHIER",
      }).catch(() => {
        if (mounted) {
          setMessage("Could not save the offline employee identity.");
        }
      });
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(
      "medistock:offline-queue-updated",
      handleQueueChange
    );

    if (navigator.onLine && canSync) {
      void Promise.resolve().then(() => syncNow());
    }

    return () => {
      mounted = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(
        "medistock:offline-queue-updated",
        handleQueueChange
      );
    };
  }, [canSync, name, refreshSummary, role, syncNow, userId]);

  const outstanding = summary.pending + summary.failed;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <div
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
          online === false
            ? "bg-amber-100 text-amber-800"
            : online === true
              ? "bg-green-100 text-green-800"
              : "bg-slate-100 text-slate-600"
        }`}
        role="status"
      >
        {online === false ? (
          <CloudOff size={14} />
        ) : (
          <Cloud size={14} />
        )}

        {online === false
          ? "Offline"
          : online === true
            ? "Online"
            : "Checking"}
      </div>

      {canSync && (
        <button
          type="button"
          onClick={() => void syncNow()}
          disabled={!online || syncing || outstanding === 0}
          className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            className={syncing ? "animate-spin" : ""}
          />
          {syncing ? "Syncing..." : `Sync now (${outstanding})`}
        </button>
      )}

      {summary.conflicts > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-2 text-xs font-semibold text-red-800">
          <AlertTriangle size={13} />
          {summary.conflicts} conflicts
        </span>
      )}

      {summary.synced > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-2 text-xs text-green-800">
          <CheckCircle2 size={13} />
          {summary.synced} synced
        </span>
      )}

      {message && (
        <span className="w-full text-right text-xs text-slate-500" aria-live="polite">
          {message}
        </span>
      )}
    </div>
  );
}