import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { savePharmacySettings } from "./actions";
import { Building2, Phone, Mail, MapPin, Save, Settings2 } from "lucide-react";

export const instant = false;

type SettingsPageProps = {
  searchParams: Promise<{ saved?: string }>;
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
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your pharmacy information and contact details.
        </p>
      </div>

      {params.saved === "1" && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
          Pharmacy settings saved successfully.
        </div>
      )}

      <form action={savePharmacySettings}>
        <div className="max-w-3xl rounded-xl border border-slate-200 bg-white shadow-sm">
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
                  These details will appear on your customer receipts.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-5 p-6">
            <div>
              <label
                htmlFor="pharmacyName"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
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
              <label
                htmlFor="phone"
                className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"
              >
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
              <label
                htmlFor="email"
                className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"
              >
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
              <label
                htmlFor="address"
                className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-700"
              >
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

          <div className="flex justify-end border-t border-slate-200 bg-slate-50 p-6">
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
    </div>
  );
}
