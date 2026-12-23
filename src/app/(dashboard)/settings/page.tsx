import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { savePharmacySettings } from "./actions";
import ResetSettingsButton from "./reset-settings-button";
import BackupExport from "./backup-export";
import FormatDataButton from "./format-data-button";
import {
  Building2,
  Phone,
  Mail,
  MapPin,
  Save,
  Settings2,
  Palette,
  Coins,
} from "lucide-react";

export const instant = false;

type SettingsPageProps = {
  searchParams: Promise<{ saved?: string; reset?: string; formatted?: string }>;
};

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  await requireRole(["ADMIN"]);

  const params = await searchParams;

  const settings = await prisma.pharmacySettings.findUnique({
    where: { id: "default" },
  });

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-teal-700">
          <Settings2 size={22} />
          <span className="text-sm font-semibold">System Configuration</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage pharmacy information, currency, and workspace appearance.
        </p>
      </div>

      {params.saved === "1" && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          Pharmacy settings saved successfully.
        </div>
      )}

      {params.reset === "1" && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          Settings have been restored to their defaults. Pharmacy records and transactions were not changed.
        </div>
      )}

      {params.formatted === "1" && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          Business data was successfully formatted. Employee accounts and pharmacy settings were preserved.
        </div>
      )}

      <form action={savePharmacySettings}>
        <div className="max-w-3xl space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
                  <Building2 size={24} />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Pharmacy Profile
                  </h2>
                  <p className="text-sm text-slate-500">
                    These details will appear on customer receipts.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <label htmlFor="pharmacyName" className="mb-2 block text-sm font-medium text-slate-700">
                  Pharmacy Name *
                </label>
                <input
                  id="pharmacyName"
                  name="pharmacyName"
                  type="text"
                  required
                  minLength={2}
                  defaultValue={settings?.pharmacyName ?? "MediStock Pharmacy"}
                  placeholder="Enter pharmacy name"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label htmlFor="phone" className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Phone size={16} /> Phone Number
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  defaultValue={settings?.phone ?? ""}
                  placeholder="Enter pharmacy phone number"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label htmlFor="email" className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <Mail size={16} /> Email Address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  defaultValue={settings?.email ?? ""}
                  placeholder="Enter pharmacy email"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label htmlFor="address" className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <MapPin size={16} /> Physical Address
                </label>
                <textarea
                  id="address"
                  name="address"
                  rows={3}
                  defaultValue={settings?.address ?? ""}
                  placeholder="Enter pharmacy physical address"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-amber-50 p-3 text-amber-700">
                  <Coins size={24} />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Currency
                  </h2>
                  <p className="text-sm text-slate-500">
                    Choose how monetary amounts are labelled and displayed.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <label htmlFor="currency" className="mb-2 block text-sm font-medium text-slate-700">
                Display Currency
              </label>
              <select
                id="currency"
                name="currency"
                defaultValue={settings?.currency ?? "SSP"}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                <option value="SSP">SSP — South Sudanese Pound (Default)</option>
                <option value="USD">USD — US Dollar</option>
                <option value="KES">KES — Kenyan Shilling</option>
                <option value="UGX">UGX — Ugandan Shilling</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
              </select>
              <p className="mt-2 text-xs text-slate-500">
                Changing this setting changes display labels only. Existing amounts and transactions are never converted.
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-6">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-3 text-blue-700">
                  <Palette size={24} />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Workspace Appearance
                  </h2>
                  <p className="text-sm text-slate-500">
                    Choose a background colour for the dashboard workspace.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <label htmlFor="theme" className="block text-sm font-medium text-slate-700">
                Background Theme
              </label>
              <select
                id="theme"
                name="theme"
                defaultValue={settings?.theme ?? "SLATE"}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                <option value="SLATE">Slate — Light grey</option>
                <option value="BLUE">Blue — Light blue</option>
                <option value="TEAL">Teal — Light teal</option>
                <option value="WARM">Warm — Soft cream</option>
              </select>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 h-10 rounded bg-slate-100" />
                  <p className="text-xs font-medium text-slate-700">Slate</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 h-10 rounded bg-blue-50" />
                  <p className="text-xs font-medium text-slate-700">Blue</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 h-10 rounded bg-teal-50" />
                  <p className="text-xs font-medium text-slate-700">Teal</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <div className="mb-2 h-10 rounded bg-amber-50" />
                  <p className="text-xs font-medium text-slate-700">Warm</p>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                This changes the dashboard workspace background. It does not switch the application to dark mode.
              </p>
            </div>
          </section>

          <div className="flex justify-end rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <Save size={18} />
              Save Settings
            </button>
          </div>
        </div>
      </form>

      <BackupExport />

      <section className="max-w-3xl rounded-xl border border-red-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Reset Settings</h2>
        <p className="mt-1 text-sm text-slate-500">
          Restore the pharmacy profile, currency, and workspace background to their default values.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          This does not delete or modify medicines, stock, sales, purchases, customers, suppliers, or financial records.
        </p>
        <div className="mt-4">
          <ResetSettingsButton />
        </div>
      </section>

      <section className="max-w-3xl rounded-xl border border-red-300 bg-red-50 p-6 shadow-sm">
        <h2 className="font-semibold text-red-800">Format All Business Data</h2>
        <p className="mt-2 text-sm text-red-800">
          Permanently delete pharmacy business records, including medicines, inventory, batches, sales, purchases, customers, suppliers, expenses, payments, and transaction history.
        </p>
        <p className="mt-2 text-sm text-slate-700">
          Employee accounts, passwords, roles, account statuses, and pharmacy profile settings will be preserved. Previous audit history and offline sync requests will be cleared.
        </p>
        <p className="mt-2 text-sm font-semibold text-red-800">
          WARNING: This operation is permanent. Download and safely store a current JSON backup before continuing.
        </p>
        <div className="mt-5">
          <FormatDataButton />
        </div>
      </section>
    </div>
  );
}