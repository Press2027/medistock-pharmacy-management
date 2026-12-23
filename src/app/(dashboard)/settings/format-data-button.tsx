"use client";

import { formatBusinessData } from "./actions";

export default function FormatDataButton() {
  return (
    <form action={formatBusinessData} className="space-y-4">
      <div>
        <label
          htmlFor="formatConfirmation"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Type FORMAT to confirm
        </label>
        <input
          id="formatConfirmation"
          name="confirmation"
          type="text"
          required
          pattern="FORMAT"
          title="Type FORMAT exactly."
          autoComplete="off"
          className="w-full rounded-lg border border-red-300 px-4 py-3 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
          placeholder="Type FORMAT"
        />
      </div>

      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          name="backupAcknowledged"
          value="yes"
          required
          className="mt-1 h-4 w-4 accent-red-700"
        />
        <span>
          I have downloaded and safely stored a current MediStock JSON backup.
        </span>
      </label>

      <button
        type="submit"
        className="rounded-lg bg-red-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-800"
      >
        Format All Business Data
      </button>
    </form>
  );
}