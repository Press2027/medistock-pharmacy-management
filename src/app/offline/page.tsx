import Link from "next/link";
import OfflinePos from "@/components/offline-pos";

export const metadata = {
  title: "Offline POS | MediStock",
  description: "Create locally saved pharmacy sales while offline.",
};

export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal-700">
              MediStock Pharmacy Management
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Offline workspace
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Continue recording sales using data previously saved on this device.
            </p>
          </div>

          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Try reconnecting
          </Link>
        </header>

        <OfflinePos />
      </div>
    </main>
  );
}