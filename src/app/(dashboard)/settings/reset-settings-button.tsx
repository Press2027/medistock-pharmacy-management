"use client";

import { resetPharmacySettings } from "./actions";

export default function ResetSettingsButton() {
  return (
    <form
      action={resetPharmacySettings}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          "Reset pharmacy settings to their defaults? This will not delete pharmacy records or transactions."
        );

        if (!confirmed) {
          event.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className="rounded-lg border border-red-300 px-5 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-50"
      >
        Reset Settings
      </button>
    </form>
  );
}