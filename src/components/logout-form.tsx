"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { LogOut } from "lucide-react";
import { clearOfflineIdentity } from "@/lib/offline/database";

type LogoutFormProps = {
  action: () => Promise<void>;
};

export default function LogoutForm({ action }: LogoutFormProps) {
  const allowSubmit = useRef(false);
  const [error, setError] = useState("");
  const [clearing, setClearing] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (allowSubmit.current) {
      allowSubmit.current = false;
      return;
    }

    event.preventDefault();

    const form = event.currentTarget;

    if (clearing) return;

    setError("");
    setClearing(true);

    try {
      // Remove only the cached employee identity.
      // Pending offline transactions are deliberately preserved.
      await clearOfflineIdentity();

      allowSubmit.current = true;
      form.requestSubmit();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not clear the cached offline identity. Please try again."
      );
      setClearing(false);
    }
  }

  return (
    <div>
      <form action={action} onSubmit={handleSubmit}>
        <button
          type="submit"
          disabled={clearing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <LogOut size={16} />
          {clearing ? "Logging out..." : "Logout"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 max-w-xs text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}