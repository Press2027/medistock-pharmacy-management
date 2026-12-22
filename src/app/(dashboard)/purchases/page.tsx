
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { receivePurchase } from "./actions";
import { recordSupplierPayment } from "../suppliers/payment-actions";
import { requireSession } from "@/lib/auth";
import PurchaseForm from "./purchase-form";
import {
  ShoppingCart,
  ClipboardList,
  PackageCheck,
  Truck,
} from "lucide-react";

export const instant = false;

export default async function PurchasesPage() {
  await connection();

  const user = await requireSession();
  const canManagePayments = user.role === "ADMIN" || user.role === "MANAGER";

  const [suppliers, medicines, purchases, settings] = await Promise.all([
    prisma.supplier.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.medicine.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.purchase.findMany({
      include: {
        supplier: true,
        createdBy: true,
        items: { include: { medicine: true } },
        supplierPayments: {
          include: { paidBy: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const totalPurchases = purchases.length;
  const orderedPurchases = purchases.filter(
    (purchase) => purchase.status === "ORDERED"
  ).length;
  const receivedPurchases = purchases.filter(
    (purchase) => purchase.status === "RECEIVED"
  ).length;

  const currency = settings?.currency ?? "SSP";

  const formatMoney = (amount: { toString(): string }) =>
    `${currency} ${Number(amount.toString()).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Purchase Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Create supplier orders and receive medicine stock.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Total Purchases</p>
            <ClipboardList className="text-teal-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {totalPurchases}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Awaiting Receipt</p>
            <Truck className="text-amber-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {orderedPurchases}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Received Orders</p>
            <PackageCheck className="text-green-600" />
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-800">
            {receivedPurchases}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-teal-50 p-2">
            <ShoppingCart className="text-teal-700" />
          </div>
          <div>
            <h2 className="font-semibold text-slate-800">
              Create Purchase Order
            </h2>
            <p className="text-sm text-slate-500">
              Add multiple medicines to one supplier order.
            </p>
          </div>
        </div>

        {suppliers.length === 0 || medicines.length === 0 ? (
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
            Register at least one active supplier and one active medicine
            before creating a purchase.
          </p>
        ) : (
          <PurchaseForm suppliers={suppliers} medicines={medicines} currency={currency} />
        )}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 font-semibold text-slate-800">
          Purchase History
        </h2>

        {purchases.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No purchases have been recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Reference</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Medicine</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Paid</th>
                  <th className="p-3">Balance</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-slate-50">
                    <td className="p-3 font-medium text-slate-800">
                      {purchase.referenceNumber}
                    </td>
                    <td className="p-3">{purchase.supplier.name}</td>
                    <td className="p-3">
                      {purchase.items.map((item) => item.medicine.name).join(", ")}
                    </td>
                    <td className="p-3">
                      {purchase.items.reduce((sum, item) => sum + item.quantity, 0)}
                    </td>
                    <td className="p-3">
                      {formatMoney(purchase.totalAmount)}
                    </td>
                    <td className="p-3 font-medium text-green-700">
                      {formatMoney(purchase.supplierPayments.reduce((sum, payment) => sum + Number(payment.amount), 0))}
                    </td>
                    <td className="p-3 font-medium text-amber-700">
                      {formatMoney(Math.max(0, Number(purchase.totalAmount) - purchase.supplierPayments.reduce((sum, payment) => sum + Number(payment.amount), 0)))}
                    </td>
                    <td className="p-3">
                      {purchase.createdAt.toLocaleDateString()}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          purchase.status === "RECEIVED"
                            ? "bg-green-100 text-green-700"
                            : purchase.status === "ORDERED"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {purchase.status}
                      </span>
                    </td>
                    <td className="p-3">
                      {purchase.status === "ORDERED" ? (
                      <form action={receivePurchase} className="min-w-64 space-y-3">
                        <input
                          type="hidden"
                          name="purchaseId"
                          value={purchase.id}
                        />

                        {purchase.items.map((item) => (
                          <div key={item.id}>
                            <label className="mb-1 block text-xs font-medium text-slate-700">
                              {item.medicine.name} - {item.batchNumber}
                            </label>
                            <input
                              name={`sellingPrice_${item.id}`}
                              type="number"
                              min="0.01"
                              step="0.01"
                              required
                              placeholder="Selling price"
                              className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                            />
                          </div>
                        ))}

                        <button
                          type="submit"
                          className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800"
                        >
                          Receive Purchase
                        </button>
                      </form>
                    ) : purchase.status === "RECEIVED" ? (
                        <div className="min-w-64 space-y-3">
                          <span className="text-xs text-green-700">
                            Stock received
                          </span>

                          <div className="rounded-lg bg-slate-50 p-3 text-xs">
                            <p className="font-semibold text-slate-700">
                              Payment Status: {
                                purchase.supplierPayments.reduce(
                                  (sum, payment) => sum + Number(payment.amount),
                                  0
                                ) >= Number(purchase.totalAmount)
                                  ? "PAID"
                                  : purchase.supplierPayments.length > 0
                                    ? "PARTIALLY PAID"
                                    : "UNPAID"
                              }
                            </p>

                            {purchase.supplierPayments.length > 0 && (
                              <div className="mt-2 space-y-2">
                                <p className="font-medium text-slate-600">
                                  Payment History
                                </p>
                                {purchase.supplierPayments.map((payment) => (
                                  <div key={payment.id} className="border-t border-slate-200 pt-2">
                                    <p className="font-medium text-green-700">
                                      {formatMoney(payment.amount)}
                                    </p>
                                    <p className="text-slate-500">
                                      {payment.method.replace("_", " ")} - {payment.paidBy.name}
                                    </p>
                                    <p className="text-slate-500">
                                      {payment.createdAt.toLocaleString()}
                                    </p>
                                    {payment.reference && (
                                      <p className="text-slate-500">Ref: {payment.reference}</p>
                                    )}
                                    {payment.notes && (
                                      <p className="text-slate-500">{payment.notes}</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {canManagePayments &&
                            Number(purchase.totalAmount) -
                              purchase.supplierPayments.reduce(
                                (sum, payment) => sum + Number(payment.amount),
                                0
                              ) > 0 && (
                              <form action={recordSupplierPayment} className="space-y-2 rounded-lg border border-teal-100 p-3">
                                <input type="hidden" name="purchaseId" value={purchase.id} />

                                <p className="text-xs font-semibold text-slate-700">
                                  Record Supplier Payment
                                </p>

                                <input
                                  name="amount"
                                  type="number"
                                  min="0.01"
                                  max={(
                                    Number(purchase.totalAmount) -
                                    purchase.supplierPayments.reduce(
                                      (sum, payment) => sum + Number(payment.amount),
                                      0
                                    )
                                  ).toFixed(2)}
                                  step="0.01"
                                  required
                                  placeholder="Payment amount"
                                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                                />

                                <select name="method" required defaultValue="CASH" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                                  <option value="CASH">Cash</option>
                                  <option value="MOBILE_MONEY">Mobile Money</option>
                                  <option value="CARD">Card</option>
                                  <option value="BANK_TRANSFER">Bank Transfer</option>
                                  <option value="OTHER">Other</option>
                                </select>

                                <input name="reference" maxLength={100} placeholder="Payment reference (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />

                                <textarea name="notes" maxLength={500} rows={2} placeholder="Notes (optional)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />

                                <button type="submit" className="w-full rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800">
                                  Record Payment
                                </button>
                              </form>
                            )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {purchase.status.replace("_", " ")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
