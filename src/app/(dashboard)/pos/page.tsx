import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SalesCart from "../sales/sales-cart";

export const instant = false;

export default async function POSPage() {
  await connection();

  const user = await requireSession();

  if (!["ADMIN", "MANAGER", "CASHIER"].includes(user.role)) {
    redirect("/sales");
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [medicines, customers, settings] = await Promise.all([
    prisma.medicine.findMany({
      where: {
        isActive: true,
        batches: {
          some: {
            quantityAvailable: { gt: 0 },
            expiryDate: { gte: today },
          },
        },
      },
      include: {
        category: {
          select: { name: true },
        },
        batches: {
          where: {
            quantityAvailable: { gt: 0 },
            expiryDate: { gte: today },
          },
          orderBy: [
            { expiryDate: "asc" },
            { createdAt: "asc" },
          ],
        },
      },
      orderBy: { name: "asc" },
    }),

    prisma.customer.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        phone: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const currency = settings?.currency ?? "SSP";

  const medicineOptions = medicines.map((medicine) => {
    const batches = medicine.batches.map((batch) => ({
      quantityAvailable: batch.quantityAvailable,
      sellingPrice: Number(batch.sellingPrice.toString()),
    }));

    return {
      id: medicine.id,
      name: medicine.name,
      sku: medicine.sku,
      available: batches.reduce(
        (sum, batch) => sum + batch.quantityAvailable,
        0
      ),
      batches,
    };
  });

  const customerOptions = customers.map((customer) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
  }));

  const totalStockUnits = medicineOptions.reduce(
    (sum, medicine) => sum + medicine.available,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Point of Sale
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Select medicines, prepare customer orders, and process payments.
          </p>
        </div>

        <div className="rounded-lg border border-teal-100 bg-teal-50 px-4 py-2">
          <p className="text-xs font-medium text-teal-700">
            Logged-in cashier
          </p>
          <p className="text-sm font-semibold text-teal-900">
            {user.name}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Available medicines</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {medicineOptions.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Available stock units</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {totalStockUnits.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Registered customers</p>
          <p className="mt-1 text-2xl font-bold text-slate-800">
            {customerOptions.length}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            New Transaction
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Add items to the cart and complete the transaction.
          </p>
        </div>

        {medicineOptions.length === 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
            No medicines currently have available, unexpired stock.
            Receive new stock or check your batch records before making a sale.
          </div>
        ) : (
          <SalesCart
            medicines={medicineOptions}
            customers={customerOptions}
            currency={currency}
          />
        )}
      </section>
    </div>
  );
}