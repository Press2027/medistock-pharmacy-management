
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import PrintButton from "./print-button";

export const instant = false;

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ saleId: string }>;
}) {
  await connection();

  const { saleId } = await params;

  const [sale, settings] = await Promise.all([
    prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        cashier: true,
        payments: {
          orderBy: { createdAt: "asc" },
        },
        items: {
          include: {
            medicine: true,
          },
        },
      },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
    }),
  ]);

  if (!sale) {
    notFound();
  }

  const pharmacyName =
    settings?.pharmacyName || "MediStock Pharmacy";
  const currency = settings?.currency ?? "SSP";

  const toCents = (amount: { toString(): string }) =>
    Math.round(Number(amount.toString()) * 100);

  const formatMoney = (cents: number) =>
    `${currency} ${(cents / 100).toFixed(2)}`;

  const totalCents = toCents(sale.total);

  const paidCents = sale.payments.reduce(
    (sum, payment) => sum + toCents(payment.amount),
    0
  );

  const balanceCents = Math.max(0, totalCents - paidCents);

  const paymentStatus =
    paidCents >= totalCents
      ? "PAID"
      : paidCents > 0
        ? "PARTIAL"
        : "UNPAID";

  const paymentStatusStyle =
    paymentStatus === "PAID"
      ? "bg-green-100 text-green-700"
      : paymentStatus === "PARTIAL"
        ? "bg-amber-100 text-amber-700"
        : "bg-red-100 text-red-700";

  return (
    <div className="space-y-6">
      <div className="receipt-no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/sales"
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={17} />
          Back to Sales
        </Link>

        <PrintButton />
      </div>

      <div className="receipt-print mx-auto max-w-md rounded-xl bg-white p-6 shadow-sm">
        <div className="text-center">
          <h1 className="text-xl font-bold uppercase">
            {pharmacyName}
          </h1>

          {settings?.address && (
            <p className="mt-1 text-sm text-slate-600">
              {settings.address}
            </p>
          )}

          {settings?.phone && (
            <p className="text-sm text-slate-600">
              Tel: {settings.phone}
            </p>
          )}

          {settings?.email && (
            <p className="text-sm text-slate-600">
              {settings.email}
            </p>
          )}

          <div className="my-4 border-t border-dashed border-slate-400" />

          <h2 className="text-lg font-bold">SALES RECEIPT</h2>
        </div>

        <div className="my-4 space-y-1 text-sm">
          <p>
            <strong>Receipt:</strong> {sale.receiptNumber}
          </p>
          <p>
            <strong>Date:</strong> {sale.createdAt.toLocaleString()}
          </p>
          <p>
            <strong>Cashier:</strong> {sale.cashier.name}
          </p>
          <p>
            <strong>Sale Status:</strong> {sale.status}
          </p>
          <p>
            <strong>Payment Status:</strong>{" "}
            <span
              className={`inline-block rounded-full px-2 py-1 text-xs font-bold ${paymentStatusStyle}`}
            >
              {paymentStatus}
            </span>
          </p>
        </div>

        <div className="border-t border-dashed border-slate-400 pt-3">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-left">
                <th className="py-2">Item</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>

            <tbody>
              {sale.items.map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="py-2 pr-2">
                    {item.medicine.name}
                    <div className="text-xs text-slate-500">
                      {formatMoney(toCents(item.unitPrice))} each
                    </div>
                  </td>

                  <td className="py-2 text-center">
                    {item.quantity}
                  </td>

                  <td className="py-2 text-right">
                    {formatMoney(toCents(item.lineTotal))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatMoney(toCents(sale.subtotal))}</span>
          </div>

          <div className="flex justify-between">
            <span>Discount</span>
            <span>{formatMoney(toCents(sale.discount))}</span>
          </div>

          <div className="flex justify-between">
            <span>Tax</span>
            <span>{formatMoney(toCents(sale.tax))}</span>
          </div>

          <div className="flex justify-between border-t border-dashed border-slate-400 pt-3 text-lg font-bold">
            <span>TOTAL</span>
            <span>{formatMoney(totalCents)}</span>
          </div>
        </div>

        <div className="mt-5 space-y-3 border-t border-dashed border-slate-400 pt-4">
          <h3 className="text-sm font-bold">PAYMENT SUMMARY</h3>

          <div className="flex justify-between text-sm">
            <span>Amount Paid</span>
            <span className="font-semibold text-green-700">
              {formatMoney(paidCents)}
            </span>
          </div>

          <div className="flex justify-between text-sm">
            <span>Outstanding Balance</span>
            <span className="font-semibold text-red-600">
              {formatMoney(balanceCents)}
            </span>
          </div>

          {sale.payments.length > 0 && (
            <div className="border-t border-slate-200 pt-3">
              <h4 className="mb-2 text-xs font-bold uppercase text-slate-500">
                Payment Transactions
              </h4>

              {sale.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="mb-2 space-y-1 text-xs"
                >
                  <div className="flex justify-between">
                    <span>
                      {payment.method.replaceAll("_", " ")}
                    </span>
                    <strong>
                      {formatMoney(toCents(payment.amount))}
                    </strong>
                  </div>

                  <div className="flex justify-between text-slate-500">
                    <span>
                      {payment.createdAt.toLocaleString()}
                    </span>
                    {payment.reference && (
                      <span>Ref: {payment.reference}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold">
            <span>FINAL PAYMENT STATUS</span>
            <span>{paymentStatus}</span>
          </div>
        </div>

        <div className="mt-6 border-t border-dashed border-slate-400 pt-4 text-center text-sm">
          <p className="font-semibold">Thank you for your purchase!</p>
          <p className="mt-1 text-xs text-slate-500">
            Please keep this receipt for your records.
          </p>
        </div>
      </div>
    </div>
  );
}
