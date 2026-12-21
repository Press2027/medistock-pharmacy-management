import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { receiveStock } from "./actions";
import {
  PackagePlus,
  Boxes,
  CalendarClock,
  ClipboardList,
} from "lucide-react";

export const instant = false;

export default async function BatchesPage() {
    await connection();
  const [medicines, suppliers, batches] = await Promise.all([
    prisma.medicine.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.batch.findMany({
      include: {
        medicine: true,
        supplier: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const totalUnits = batches.reduce(
    (total, batch) => total + batch.quantityAvailable,
    0
  );

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiringBatches = batches.filter((batch) => {
    const daysLeft =
      (batch.expiryDate.getTime() - today.getTime()) /
      (1000 * 60 * 60 * 24);

    return batch.quantityAvailable > 0 && daysLeft >= 0 && daysLeft <= 30;
  }).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Batch Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Receive medicine stock and monitor batch quantities and expiry dates.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Total Batches</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {batches.length}
              </h2>
            </div>
            <ClipboardList className="text-teal-700" size={28} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Available Units</p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {totalUnits}
              </h2>
            </div>
            <Boxes className="text-teal-700" size={28} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Expiring Within 30 Days</p>
              <h2 className="mt-2 text-2xl font-bold text-amber-600">
                {expiringBatches}
              </h2>
            </div>
            <CalendarClock className="text-amber-600" size={28} />
          </div>
        </div>
      </div>

      {/* Receive Stock Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <PackagePlus className="text-teal-700" size={22} />
          <h2 className="font-semibold text-slate-900">
            Receive New Stock
          </h2>
        </div>

        {medicines.length === 0 || suppliers.length === 0 ? (
          <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
            {medicines.length === 0 && (
              <p>Register at least one active medicine first.</p>
            )}
            {suppliers.length === 0 && (
              <p>Register at least one active supplier first.</p>
            )}
          </div>
        ) : (
          <form action={receiveStock} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Medicine *
              </label>
              <select
                name="medicineId"
                required
                className="w-full rounded-lg border p-2.5"
                defaultValue=""
              >
                <option value="" disabled>Select medicine</option>
                {medicines.map((medicine) => (
                  <option key={medicine.id} value={medicine.id}>
                    {medicine.name} ({medicine.sku})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Supplier *
              </label>
              <select
                name="supplierId"
                required
                className="w-full rounded-lg border p-2.5"
                defaultValue=""
              >
                <option value="" disabled>Select supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Batch Number *
              </label>
              <input
                name="batchNumber"
                required
                className="w-full rounded-lg border p-2.5"
                placeholder="e.g. BATCH-001"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Expiry Date *
              </label>
              <input
                name="expiryDate"
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                className="w-full rounded-lg border p-2.5"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Quantity Received *
              </label>
              <input
                name="quantityReceived"
                type="number"
                min="1"
                required
                className="w-full rounded-lg border p-2.5"
                placeholder="e.g. 500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Purchase Price per Unit *
              </label>
              <input
                name="purchasePrice"
                type="number"
                min="0.01"
                step="0.01"
                required
                className="w-full rounded-lg border p-2.5"
                placeholder="e.g. 0.50"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Selling Price per Unit *
              </label>
              <input
                name="sellingPrice"
                type="number"
                min="0.01"
                step="0.01"
                required
                className="w-full rounded-lg border p-2.5"
                placeholder="e.g. 0.75"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 font-medium text-white transition-colors hover:bg-teal-800"
              >
                <PackagePlus size={18} />
                Receive Stock
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Batch List */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-semibold text-slate-900">
            Received Batches
          </h2>
          <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-700">
            {batches.length} batches
          </span>
        </div>

        {batches.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No stock received yet. Use the form above to register your first batch.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">Batch Number</th>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Expiry Date</th>
                  <th className="px-5 py-3">Received</th>
                  <th className="px-5 py-3">Available</th>
                  <th className="px-5 py-3">Purchase Price</th>
                  <th className="px-5 py-3">Selling Price</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {batches.map((batch) => (
                  <tr key={batch.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {batch.medicine.name}
                    </td>
                    <td className="px-5 py-4">{batch.batchNumber}</td>
                    <td className="px-5 py-4">{batch.supplier.name}</td>
                    <td className="px-5 py-4">
                      {batch.expiryDate.toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4">{batch.quantityReceived}</td>
                    <td className="px-5 py-4 font-semibold">
                      {batch.quantityAvailable}
                    </td>
                    <td className="px-5 py-4">
                      {Number(batch.purchasePrice).toFixed(2)}
                    </td>
                    <td className="px-5 py-4">
                      {Number(batch.sellingPrice).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
