import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  UserRound,
  ShoppingBag,
  Wallet,
  CreditCard,
  RotateCcw,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const instant = false;

const toCents = (amount: { toString(): string }) =>
  Math.round(Number(amount.toString()) * 100);

const formatMoney = (cents: number) =>
  (cents / 100).toFixed(2);

const formatDate = (date: Date) =>
  new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const saleStatusStyle: Record<string, string> = {
  COMPLETED: "bg-green-100 text-green-700",
  VOIDED: "bg-red-100 text-red-700",
  REFUNDED: "bg-purple-100 text-purple-700",
};

const paymentStatusStyle: Record<string, string> = {
  PAID: "bg-green-100 text-green-700",
  PARTIAL: "bg-amber-100 text-amber-700",
  UNPAID: "bg-red-100 text-red-700",
};

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  await connection();

  const { customerId } = await params;

  const [customer, settings] = await Promise.all([
    prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      sales: {
        orderBy: { createdAt: "desc" },
        include: {
          payments: {
            orderBy: { createdAt: "desc" },
          },
          refund: true,
          cashier: {
            select: { name: true },
          },
        },
      },
    },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const currency = settings?.currency ?? "SSP";

  if (!customer) {
    notFound();
  }

  const completedSales = customer.sales.filter(
    (sale) => sale.status === "COMPLETED"
  );

  const completedSalesCents = completedSales.reduce(
    (sum, sale) => sum + toCents(sale.total),
    0
  );

  const paymentsReceivedCents = customer.sales.reduce(
    (sum, sale) =>
      sum +
      sale.payments.reduce(
        (paymentSum, payment) =>
          paymentSum + toCents(payment.amount),
        0
      ),
    0
  );

  const refundsIssuedCents = customer.sales.reduce(
    (sum, sale) =>
      sum + (sale.refund ? toCents(sale.refund.amount) : 0),
    0
  );

  const outstandingCents = completedSales.reduce(
    (sum, sale) => {
      const paid = sale.payments.reduce(
        (paymentSum, payment) =>
          paymentSum + toCents(payment.amount),
        0
      );

      return sum + Math.max(0, toCents(sale.total) - paid);
    },
    0
  );

  const netPaymentsCents =
    paymentsReceivedCents - refundsIssuedCents;

  const summaryCards = [
    {
      label: "Completed purchases",
      value: completedSales.length.toString(),
      icon: ShoppingBag,
      color: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      label: "Completed sales",
      value: `${currency} ${formatMoney(completedSalesCents)}`,
      icon: Wallet,
      color: "text-indigo-600",
      background: "bg-indigo-50",
    },
    {
      label: "Payments received",
      value: `${currency} ${formatMoney(paymentsReceivedCents)}`,
      icon: CreditCard,
      color: "text-green-600",
      background: "bg-green-50",
    },
    {
      label: "Refunds issued",
      value: `${currency} ${formatMoney(refundsIssuedCents)}`,
      icon: RotateCcw,
      color: "text-purple-600",
      background: "bg-purple-50",
    },
    {
      label: "Outstanding balance",
      value: `${currency} ${formatMoney(outstandingCents)}`,
      icon: Wallet,
      color: "text-amber-600",
      background: "bg-amber-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/customers"
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={17} />
          Back to Customers
        </Link>

        <Link
          href="/sales"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          New Sale
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <UserRound size={28} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                {customer.name}
              </h1>

              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  customer.isActive
                    ? "bg-green-100 text-green-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {customer.isActive ? "Active" : "Inactive"}
              </span>
            </div>

            <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
              <p>
                <span className="font-medium text-slate-800">Phone:</span>{" "}
                {customer.phone || "Not provided"}
              </p>
              <p>
                <span className="font-medium text-slate-800">Email:</span>{" "}
                {customer.email || "Not provided"}
              </p>
              <p>
                <span className="font-medium text-slate-800">Address:</span>{" "}
                {customer.address || "Not provided"}
              </p>
              <p>
                <span className="font-medium text-slate-800">Customer since:</span>{" "}
                {formatDate(customer.createdAt)}
              </p>
            </div>

            {customer.notes && (
              <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                <span className="font-semibold text-slate-800">Notes:</span>{" "}
                {customer.notes}
              </div>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Purchase Summary
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm text-slate-500">{card.label}</p>
                  <span className={`rounded-lg p-2 ${card.background} ${card.color}`}>
                    <Icon size={19} />
                  </span>
                </div>

                <p className="mt-3 text-2xl font-bold text-slate-900">
                  {card.value}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-3 text-sm text-slate-500">
          Net payments after refunds:{" "}
          <span className="font-semibold text-slate-800">
            {formatMoney(netPaymentsCents)}
          </span>
        </p>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Purchase History
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            All sales associated with this customer, including voided and refunded transactions.
          </p>
        </div>

        {customer.sales.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingBag className="mx-auto text-slate-300" size={36} />
            <p className="mt-3 font-medium text-slate-700">
              No purchase history
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Sales linked to this customer will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Receipt</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Cashier</th>
                  <th className="px-5 py-3">Total</th>
                  <th className="px-5 py-3">Paid</th>
                  <th className="px-5 py-3">Balance</th>
                  <th className="px-5 py-3">Sale Status</th>
                  <th className="px-5 py-3">Payment</th>
                  <th className="px-5 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {customer.sales.map((sale) => {
                  const paid = sale.payments.reduce(
                    (sum, payment) => sum + toCents(payment.amount),
                    0
                  );

                  const total = toCents(sale.total);
                  const balance =
                    sale.status === "COMPLETED"
                      ? Math.max(0, total - paid)
                      : 0;

                  return (
                    <tr key={sale.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">
                        {sale.receiptNumber}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(sale.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {sale.cashier.name}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-800">
                        {currency} {formatMoney(total)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-green-700">
                        {currency} {formatMoney(paid)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-amber-700">
                        {currency} {formatMoney(balance)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            saleStatusStyle[sale.status] ||
                            "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {sale.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            paymentStatusStyle[sale.paymentStatus] ||
                            "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {sale.paymentStatus}
                        </span>
                        {sale.refund && (
                          <p className="mt-1 text-xs text-purple-600">
                            Refund: {currency} {formatMoney(toCents(sale.refund.amount))}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <Link
                          href={`/sales/${sale.id}/receipt`}
                          className="font-medium text-blue-600 hover:text-blue-800"
                        >
                          View receipt
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}