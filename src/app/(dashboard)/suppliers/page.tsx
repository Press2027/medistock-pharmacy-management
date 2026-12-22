import { io } from "next/cache";
import { prisma } from "@/lib/prisma";
import { createSupplier } from "./actions";
import OfflineSuppliersCache from "@/components/offline-suppliers-cache";
import {
  Truck,
  Plus,
  Phone,
  Mail,
  MapPin,
  Users,
} from "lucide-react";

const money = (value: number, currency: string) =>
  `${currency} ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const instant = false;

export default async function SuppliersPage() {
  await io();

  const [suppliers, settings] = await Promise.all([
    prisma.supplier.findMany({
      include: {
        purchases: {
          where: { status: "RECEIVED" },
          select: {
            id: true,
            referenceNumber: true,
            totalAmount: true,
            createdAt: true,
            supplierPayments: {
              select: { amount: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const currency = settings?.currency ?? "SSP";

  const activeSuppliers = suppliers.filter(
    (supplier) => supplier.isActive
  ).length;

  const supplierTotals = suppliers.map((supplier) => {
    const totalCents = supplier.purchases.reduce(
      (sum, purchase) => sum + Math.round(Number(purchase.totalAmount) * 100),
      0
    );

    const paidCents = supplier.purchases.reduce(
      (sum, purchase) =>
        sum + purchase.supplierPayments.reduce(
          (paymentSum, payment) =>
            paymentSum + Math.round(Number(payment.amount) * 100),
          0
        ),
      0
    );

    return {
      id: supplier.id,
      total: totalCents / 100,
      paid: paidCents / 100,
      balance: Math.max(totalCents - paidCents, 0) / 100,
    };
  });

  const totalSupplierPurchases = supplierTotals.reduce(
    (sum, supplier) => sum + supplier.total,
    0
  );

  const totalSupplierPayments = supplierTotals.reduce(
    (sum, supplier) => sum + supplier.paid,
    0
  );

  const totalSupplierBalance = supplierTotals.reduce(
    (sum, supplier) => sum + supplier.balance,
    0
  );

  const offlineSuppliers = suppliers
    .filter((supplier) => supplier.isActive)
    .map((supplier) => ({
      id: supplier.id,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
    }));

  return (
    <div className="space-y-8">
      <OfflineSuppliersCache suppliers={offlineSuppliers} />
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Supplier Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Register and manage medicine suppliers.
        </p>
      </div>

      {/* Supplier Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Total Suppliers
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {suppliers.length}
              </h2>
            </div>
            <Truck className="text-teal-700" size={28} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Active Suppliers
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {activeSuppliers}
              </h2>
            </div>
            <Users className="text-teal-700" size={28} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Received Purchases</p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            {money(totalSupplierPurchases, currency)}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Payments Made</p>
          <h2 className="mt-2 text-2xl font-bold text-teal-700">
            {money(totalSupplierPayments, currency)}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Outstanding Balance</p>
          <h2 className="mt-2 text-2xl font-bold text-amber-700">
            {money(totalSupplierBalance, currency)}
          </h2>
        </div>
      </div>

      {/* Registration Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <Plus className="text-teal-700" size={21} />
          <h2 className="font-semibold text-slate-900">
            Register New Supplier
          </h2>
        </div>

        <form action={createSupplier} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">
              Supplier Name *
            </label>
            <input
              name="name"
              required
              minLength={2}
              className="w-full rounded-lg border p-2.5"
              placeholder="e.g. Juba Medical Supplies"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Contact Person
            </label>
            <input
              name="contactPerson"
              className="w-full rounded-lg border p-2.5"
              placeholder="Contact person's name"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Phone Number
            </label>
            <input
              name="phone"
              type="tel"
              className="w-full rounded-lg border p-2.5"
              placeholder="e.g. +211..."
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              Email Address
            </label>
            <input
              name="email"
              type="email"
              className="w-full rounded-lg border p-2.5"
              placeholder="supplier@example.com"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">
              Address
            </label>
            <textarea
              name="address"
              rows={3}
              className="w-full rounded-lg border p-2.5"
              placeholder="Supplier business address"
            />
          </div>

          <button
            type="submit"
            className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 font-medium text-white transition-colors hover:bg-teal-800 sm:col-span-2"
          >
            <Plus size={18} />
            Save Supplier
          </button>
        </form>
      </section>

      {/* Suppliers Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-semibold text-slate-900">
            Registered Suppliers
          </h2>

          <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-700">
            {suppliers.length} suppliers
          </span>
        </div>

        {suppliers.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No suppliers registered yet. Add your first supplier above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-5 py-3">Contact Person</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Address</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {suppliers.map((supplier) => (
                  <tr key={supplier.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {supplier.name}
                    </td>

                    <td className="px-5 py-4">
                      {supplier.contactPerson || "-"}
                    </td>

                    <td className="px-5 py-4">
                      {supplier.phone ? (
                        <span className="flex items-center gap-2">
                          <Phone size={14} />
                          {supplier.phone}
                        </span>
                      ) : "-"}
                    </td>

                    <td className="px-5 py-4">
                      {supplier.email ? (
                        <span className="flex items-center gap-2">
                          <Mail size={14} />
                          {supplier.email}
                        </span>
                      ) : "-"}
                    </td>

                    <td className="px-5 py-4">
                      {supplier.address ? (
                        <span className="flex items-center gap-2">
                          <MapPin size={14} />
                          {supplier.address}
                        </span>
                      ) : "-"}
                    </td>


                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          supplier.isActive
                            ? "bg-green-50 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {supplier.isActive ? "Active" : "Inactive"}
                      </span>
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