import InventoryActions from "./inventory-actions";
import { prisma } from "@/lib/prisma";
import { io } from "next/cache";
import {
  Boxes,
  AlertTriangle,
  CalendarClock,
  PackageCheck,
} from "lucide-react";

export const instant = false;

export default async function InventoryPage() {
  await io();

  const medicines = await prisma.medicine.findMany({    where: { isActive: true },
    include: {
      category: true,
      batches: {
        orderBy: { expiryDate: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryLimit = new Date(today);
  expiryLimit.setDate(expiryLimit.getDate() + 30);

  const inventory = medicines.map((medicine) => {
    const availableBatches = medicine.batches.filter(
      (batch) =>
        batch.quantityAvailable > 0 &&
        batch.expiryDate >= today
    );

    const totalStock = availableBatches.reduce(
      (total, batch) => total + batch.quantityAvailable,
      0
    );

    const lowStock = totalStock <= medicine.minimumStock;

    const expiringBatches = availableBatches.filter(
      (batch) => batch.expiryDate <= expiryLimit
    );

    return {
      ...medicine,
      totalStock,
      lowStock,
      expiringBatches,
      availableBatches,
    };
  });

  const totalMedicines = medicines.length;

  const lowStockCount = inventory.filter(
    (medicine) => medicine.lowStock
  ).length;

  const expiringCount = inventory.reduce(
    (total, medicine) =>
      total + medicine.expiringBatches.length,
    0
  );


const totalUnits = inventory.reduce(
  (total, medicine) => total + medicine.totalStock,
  0
);

const exportRows = inventory.map((medicine) => ({
  name: medicine.name,
  sku: medicine.sku,
  category: medicine.category.name,
  unit: medicine.unit,
  totalStock: medicine.totalStock,
  minimumStock: medicine.minimumStock,
  status: medicine.lowStock ? "Low Stock" : "In Stock",
}));

  const stats = [
    {
      title: "Registered Medicines",
      value: totalMedicines,
      icon: Boxes,
      color: "bg-blue-50 text-blue-700",
    },
    {
      title: "Total Available Units",
      value: totalUnits,
      icon: PackageCheck,
      color: "bg-teal-50 text-teal-700",

    },
    {
      title: "Low Stock Medicines",
      value: lowStockCount,
      icon: AlertTriangle,
      color: "bg-amber-50 text-amber-700",
    },
    {
      title: "Expiring Batches",
      value: expiringCount,
      icon: CalendarClock,
      color: "bg-red-50 text-red-700",
    },
  ];

  return (
    <div className="space-y-8">
    <div className="hidden print:block mb-6">
  <h1 className="text-2xl font-bold text-black">MEDISTOCK</h1>
  <h2 className="mt-2 text-xl font-semibold text-black">
    INVENTORY REPORT
  </h2>
  <p className="mt-2 text-sm text-black">
    Generated: {new Date().toLocaleString()}
  </p>
  <p className="text-sm text-black">
    Total Medicines: {totalMedicines} | Available Units: {totalUnits}
  </p>
  <hr className="mt-4 border-black" />
</div>

    <div className="flex flex-wrap items-center justify-between gap-4">
    <div>
        <h1 className="text-2xl font-bold text-slate-900">
        Inventory Management
        </h1>

        <p className="mt-1 text-sm text-slate-500">
        Monitor medicine quantities, batches, and expiry dates.
        </p>
    </div>

    <InventoryActions rows={exportRows} />
    </div>


      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {stat.title}
                </p>

                <div className={`rounded-lg p-3 ${stat.color}`}>
                  <Icon size={21} />
                </div>
              </div>

              <h2 className="mt-5 text-2xl font-bold text-slate-900">
                {stat.value}
              </h2>
            </div>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900">
            Stock Overview
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Current stock levels for registered medicines.
          </p>
        </div>

        {inventory.length === 0 ? (
          <div className="p-10 text-center">
            <Boxes
              size={40}
              className="mx-auto text-slate-300"
            />

            <p className="mt-3 font-medium text-slate-700">
              No medicines registered yet.
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Register medicines before managing their inventory.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Available Stock</th>
                  <th className="px-5 py-3">Minimum Stock</th>
                  <th className="px-5 py-3">Stock Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {inventory.map((medicine) => (
                  <tr
                    key={medicine.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {medicine.name}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {medicine.sku}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {medicine.category.name}
                    </td>

                    <td className="px-5 py-4 font-semibold text-slate-800">
                      {medicine.totalStock} {medicine.unit}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {medicine.minimumStock}
                    </td>

                    <td className="px-5 py-4">
                      {medicine.lowStock ? (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                          Low Stock
                        </span>
                      ) : (
                        <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-medium text-teal-800">
                          In Stock
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900">
            Expiry Monitoring
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Batches expiring within the next 30 days.
          </p>
        </div>

        {expiringCount === 0 ? (
          <p className="p-6 text-sm text-slate-500">
            No batches approaching their expiry date.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3">Medicine</th>
                  <th className="px-5 py-3">Batch Number</th>
                  <th className="px-5 py-3">Expiry Date</th>
                  <th className="px-5 py-3">Quantity</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {inventory.flatMap((medicine) =>
                  medicine.expiringBatches.map((batch) => (
                    <tr key={batch.id}>
                      <td className="px-5 py-4 font-medium">
                        {medicine.name}
                      </td>

                      <td className="px-5 py-4">
                        {batch.batchNumber}
                      </td>

                      <td className="px-5 py-4 text-amber-700">
                        {batch.expiryDate.toLocaleDateString()}
                      </td>

                      <td className="px-5 py-4">
                        {batch.quantityAvailable}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
