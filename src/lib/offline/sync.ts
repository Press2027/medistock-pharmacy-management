"use client";

import {
  getPendingTransactions,
  updateOfflineTransaction,
  type OfflineTransaction,
} from "./database";

type SyncResult = {
  synced: number;
  conflicts: number;
  failed: number;
  deferred: number;
};

let activeSync: {
  userId: string;
  promise: Promise<SyncResult>;
} | null = null;

function notifyQueueChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("medistock:offline-queue-updated"));
  }
}

async function runSynchronization(userId: string): Promise<SyncResult> {
  const result: SyncResult = {
    synced: 0,
    conflicts: 0,
    failed: 0,
    deferred: 0,
  };

  const transactions: OfflineTransaction[] =
    await getPendingTransactions(userId);

  for (const transaction of transactions) {
    if (transaction.createdByUserId !== userId) continue;

    await updateOfflineTransaction(transaction.id, {
      status: "SYNCING",
      attempts: transaction.attempts + 1,
      lastError: undefined,
    });

    notifyQueueChanged();

    try {
      const response = await fetch("/api/offline/sync", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: transaction.id,
          createdByUserId: transaction.createdByUserId,
          type: transaction.type,
          payload: transaction.payload,
        }),
      });

      const body = await response.json().catch(() => null);

      if (body?.status === "SYNCED" && response.ok) {
        await updateOfflineTransaction(transaction.id, {
          status: "SYNCED",
          serverResult: body.result || undefined,
          lastError: undefined,
        });

        result.synced++;
      } else if (
        response.status === 409 ||
        body?.status === "CONFLICT"
      ) {
        await updateOfflineTransaction(transaction.id, {
          status: "CONFLICT",
          lastError:
            body?.message ||
            "The server found a transaction conflict. Review this transaction.",
        });

        result.conflicts++;
      } else if (
        response.status === 202 &&
        body?.status === "PROCESSING"
      ) {
        await updateOfflineTransaction(transaction.id, {
          status: "PENDING",
          lastError: "The server is still processing this request.",
        });

        result.deferred++;
      } else if (body?.retryable === true) {
        await updateOfflineTransaction(transaction.id, {
          status: "PENDING",
          lastError:
            body?.message ||
            "The server requested a retry. This transaction remains queued.",
        });

        result.deferred++;
      } else if (response.status === 401 || response.status === 403) {
        await updateOfflineTransaction(transaction.id, {
          status: "FAILED",
          lastError:
            "Your session is not authorized to synchronize this transaction. Sign in with the original employee account.",
        });

        result.failed++;

        // Stop here: the remaining queue belongs to this employee.
        break;
      } else {
        await updateOfflineTransaction(transaction.id, {
          status: "FAILED",
          lastError:
            body?.message ||
            "Synchronization failed. You can retry this transaction.",
        });

        result.failed++;
      }
    } catch {
      await updateOfflineTransaction(transaction.id, {
        status: "FAILED",
        lastError:
          "The server could not be reached. This transaction remains on this device.",
      });

      result.failed++;
    }

    notifyQueueChanged();
  }

  return result;
}

export function synchronizePendingTransactions(
  userId: string
): Promise<SyncResult> {
  if (!userId) {
    return Promise.reject(new Error("Employee identity is required."));
  }

  if (activeSync) {
    if (activeSync.userId === userId) {
      return activeSync.promise;
    }

    return Promise.reject(
      new Error(
        "Another employee's synchronization is already in progress. Wait for it to finish before switching employees."
      )
    );
  }

  const promise = runSynchronization(userId).finally(() => {
    activeSync = null;
    notifyQueueChanged();
  });

  activeSync = { userId, promise };

  return promise;
}

export type { SyncResult };