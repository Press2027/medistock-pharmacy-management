import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  AlertTriangle,
  PackageCheck,
  ShoppingCart,
  AlertCircle,
} from "lucide-react";

export const instant = false;

export default async function LowStockPage() {
  await connection();
  await requireRole(["ADMIN", "MANAGER", "VIEWER"]);

  const medicines = await prisma.medicine.findMany({
    where: { isActive: true },
    include: {
      category: {
        select: { name: true },
      },
      batches: {
        select: {
          quantityAvailable: true,
          expiryDate: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const lowStockMedicines = medicines
    .map((medicine) => {
      const availableStock = medicine.batches
        .filter(
          (batch) =>
            batch.quantityAvailable > 0 &&
            batch.expiryDate >= today
        )
        .reduce(
          (total, batch) => total + batch.quantityAvailable,
          0
        );

      const recommendedOrder = Math.max(
        0,
        medicine.minimumStock * 2 - availableStock
      );

      return {
        id: medicine.id,
        name: medicine.name,
        sku: medicine.sku,
        category: medicine.category.name,
        unit: medicine.unit,
        minimumStock: medicine.minimumStock,
        availableStock,
        shortage: Math.max(
          0,
          medicine.minimumStock - availableStock
        ),
        recommendedOrder,
      };
    })
    .filter(
      (medicine) =>
        medicine.availableStock <= medicine.minimumStock
    );

  const outOfStock = lowStockMedicines.filter(
    (medicine) => medicine.availableStock === 0
  ).length;

  const criticalStock = lowStockMedicines.filter(
    (medicine) =>
      medicine.availableStock > 0 &&
      medicine.availableStock <= medicine.minimumStock / 2
  ).length;

  const totalRecommended = lowStockMedicines.reduce(
    (total, medicine) => total + medicine.recommendedOrder,
    0
  );

  const stats = [
    {
      title: "Low-Stock Medicines",
      value: lowStockMedicines.length,
      icon: AlertTriangle,
      color: "bg-amber-50 text-amber-700",
    },
    {
      title: "Out of Stock",
      value: outOfStock,
      icon: AlertCircle,
      color: "bg-red-50 text-red-700",
    },
    {
      title: "Critical Stock",
      value: criticalStock,
      icon: PackageCheck,
      color: "bg-orange-50 text-orange-700",
    },
    {
      title: "Recommended Order Units",
      value: totalRecommended,
      icon: ShoppingCart,
      color: "bg-blue-50 text-blue-700",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Low-Stock Alerts
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor medicines that need replenishment and review reorder recommendations.
          </p>
        </div>

        <Link
          href="/purchases"
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <ShoppingCart size={17} />
          Manage Purchases
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
            Medicines Requiring Replenishment
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Reorder recommendations target twice the minimum stock level.
            Expired batches are excluded from available stock.
          </p>
        </div>

        {lowStockMedicines.length === 0 ? (
          <div className="p-10 text-center">
            <PackageCheck
              size={42}
              className="mx-auto text-teal-500"
            />
            <p className="mt-3 font-semibold text-slate-800">
              All medicines are sufficiently stocked.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              No active medicines currently require replenishment.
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
                  <th className="px-5 py-3">Available</th>
                  <th className="px-5 py-3">Minimum</th>
                  <th className="px-5 py-3">Shortage</th>
                  <th className="px-5 py-3">Recommended Order</th>
                  <th className="px-5 py-3">Priority</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {lowStockMedicines.map((medicine) => {
                  const out = medicine.availableStock === 0;
                  const critical =
                    !out &&
                    medicine.availableStock <=
                      medicine.minimumStock / 2;

                  return (
                    <tr
                      key={medicine.id}
                      className="hover:bg-slate-50"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {medicine.name}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {medicine.sku}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {medicine.category}
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {medicine.availableStock} {medicine.unit}
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {medicine.minimumStock}
                      </td>
                      <td className="px-5 py-4 font-medium text-red-700">
                        {medicine.shortage}
                      </td>
                      <td className="px-5 py-4 font-bold text-teal-700">
                        {medicine.recommendedOrder} {medicine.unit}
                      </td>
                      <td className="px-5 py-4">
                        {out ? (
                          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                            Out of Stock
                          </span>
                        ) : critical ? (
                          <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">
                            Critical
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                            Low Stock
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Recommendations are estimates based on current stock and minimum stock settings.
        Review supplier availability and expected demand before placing an order.
      </p>
    </div>
  );
}