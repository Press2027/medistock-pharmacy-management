import Link from "next/link";
import { connection } from "next/server";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SalesCart from "./sales-cart";
import SalesActions from "./sales-actions";
import OfflineSalesCache from "@/components/offline-sales-cache";
export const instant = false;


function amount(value: number, currency: string) {
  return `${currency} ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusStyle(status: string) {
  switch (status) {
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800";
    case "VOIDED":
      return "bg-red-100 text-red-800";
    case "REFUNDED":
      return "bg-purple-100 text-purple-800";
    case "PAID":
      return "bg-emerald-100 text-emerald-800";
    case "PARTIAL":
      return "bg-amber-100 text-amber-800";
    case "UNPAID":
      return "bg-red-100 text-red-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export default async function SalesPage() {
  await connection();

  const user = await requireSession();

  const canCreate = ["ADMIN", "MANAGER", "CASHIER"].includes(user.role);
  const canManage = ["ADMIN", "MANAGER"].includes(user.role);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [medicines, customers, sales, settings] = await Promise.all([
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
      select: { id: true, name: true, phone: true },
      orderBy: { name: "asc" },
    }),
prisma.sale.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        cashier: {
          select: { name: true },
        },
        customer: {
          select: { name: true, phone: true },
        },
        items: {
          include: {
            medicine: {
              select: {
                name: true,
                sku: true,
              },
            },
          },
        },
        payments: {
          select: { amount: true },
        },
      },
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
  const saleRows = sales.map((sale) => {
    const total = Number(sale.total.toString());

    const paid = sale.payments.reduce(
      (sum, payment) =>
        sum + Number(payment.amount.toString()),
      0
    );

    const balance = Math.max(0, total - paid);

    return {
      sale,
      total,
      paid,
      balance,
      hasPayments: sale.payments.length > 0,
      itemCount: sale.items.reduce(
        (sum, item) => sum + item.quantity,
        0
      ),
    };
  });

  const offlineSales = saleRows.map(({ sale, total, paid, balance }) => ({
    id: sale.id,
    receiptNumber: sale.receiptNumber,
    total,
    paid,
    balance,
    paymentStatus: sale.paymentStatus,
    status: sale.status,
  }));
  const totalOutstanding = saleRows
    .filter(({ sale }) => sale.status === "COMPLETED")
    .reduce((sum, row) => sum + row.balance, 0);

  const completedSales = saleRows.filter(
    ({ sale }) => sale.status === "COMPLETED"
  );

  const totalRevenue = completedSales.reduce(
    (sum, row) => sum + row.total,
    0
  );

  const totalCollected = completedSales.reduce(
    (sum, row) => sum + row.paid,
    0
  );

  return (
    <div className="space-y-8">
      {canCreate && <OfflineSalesCache sales={offlineSales} />}
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Sales Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create sales, manage payments, and review transaction history.
          </p>
        </div>

        <div className="text-sm text-slate-500">
          Showing the latest {sales.length} sales
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">
            Completed Sales
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {completedSales.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">
            Sales Value
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {amount(totalRevenue, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">
            Payments Collected
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {amount(totalCollected, currency)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">
            Outstanding Balance
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {amount(totalOutstanding, currency)}
          </p>
        </div>
      </div>

      {/* New sale */}
      {canCreate && (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Create New Sale
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select medicines, enter quantities, apply discounts, and record payment.
            </p>
          </div>

          {medicineOptions.length > 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <SalesCart medicines={medicineOptions} customers={customerOptions} currency={currency} />
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
              <h3 className="font-semibold text-amber-900">
                No medicines available for sale
              </h3>
              <p className="mt-1 text-sm text-amber-800">
                Add active medicines with available, non-expired stock batches before creating a sale.
              </p>
              {canManage && (
                <Link
                  href="/inventory"
                  className="mt-3 inline-block text-sm font-semibold text-amber-900 underline"
                >
                  Review inventory
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {/* Sales history */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800">
            Sales History
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Review receipts, payment balances, and available transaction actions.
          </p>
        </div>

        {saleRows.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <h3 className="font-semibold text-slate-700">
              No sales recorded yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              New transactions will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="min-w-[1100px] w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-4">Receipt</th>
                    <th className="px-4 py-4">Date</th>
                    <th className="px-4 py-4">Cashier</th>
                    <th className="px-4 py-4">Customer</th>
                    <th className="px-4 py-4">Items</th>
                    <th className="px-4 py-4 text-right">Total</th>
                    <th className="px-4 py-4 text-right">Paid</th>
                    <th className="px-4 py-4 text-right">Balance</th>
                    <th className="px-4 py-4">Payment</th>
                    <th className="px-4 py-4">Sale Status</th>
                    <th className="px-4 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {saleRows.map(
                    ({
                      sale,
                      total,
                      paid,
                      balance,
                      hasPayments,
                      itemCount,
                    }) => {
                      const canEdit =
                        canManage &&
                        sale.status === "COMPLETED" &&
                        !hasPayments;

                      const canCollectPayment =
                        ["ADMIN", "MANAGER", "CASHIER"].includes(user.role) &&
                        sale.status === "COMPLETED" &&
                        balance > 0;

                      return (
                        <tr key={sale.id} className="align-top hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-4 font-semibold text-teal-700">
                            {sale.receiptNumber}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                            {new Intl.DateTimeFormat("en-GB", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(sale.createdAt)}
                          </td>

                          <td className="px-4 py-4 text-slate-700">
                            {sale.cashier.name}
                          </td>

                          <td className="px-4 py-4 text-slate-700">
                            <p>{sale.customer?.name || "Walk-in"}</p>
                            {sale.customer?.phone && (
                              <p className="mt-1 text-xs text-slate-500">
                                {sale.customer.phone}
                              </p>
                            )}
                          </td>

                          <td className="max-w-64 px-4 py-4">
                            <p className="font-medium text-slate-700">
                              {itemCount} unit{itemCount === 1 ? "" : "s"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {sale.items
                                .map(
                                  (item) =>
                                    `${item.medicine.name} × ${item.quantity}`
                                )
                                .join(", ")}
                            </p>
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-right font-medium text-slate-800">
                            {amount(total, currency)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-right text-emerald-700">
                            {amount(paid, currency)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-amber-700">
                            {amount(balance, currency)}
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(sale.paymentStatus)}`}
                            >
                              {sale.paymentStatus}
                            </span>
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(sale.status)}`}
                            >
                              {sale.status}
                            </span>
                          </td>

                          <td className="min-w-52 px-4 py-4">
                            <SalesActions
                              saleId={sale.id}
                              canManage={canManage}
                              canEdit={canEdit}
                              hasPayments={hasPayments}
                              canCollectPayment={canCollectPayment}
                              balance={balance}
                              currency={currency}
                            />
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}