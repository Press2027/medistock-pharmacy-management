
"use client";

import Link from "next/link";
import { useState } from "react";
import { refundAndVoidSale, collectPayment } from "./actions";
import { Eye, Pencil, Ban, Wallet } from "lucide-react";

type SalesActionsProps = {
  saleId: string;
  canManage: boolean;
  canEdit: boolean;
  hasPayments: boolean;
  canCollectPayment: boolean;
  balance: number;
  currency?: string;
};

export default function SalesActions({
  saleId,
  canManage,
  canEdit,
  hasPayments,
  canCollectPayment,
  balance,
  currency = "SSP",
}: SalesActionsProps) {
  const [showVoidForm, setShowVoidForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/sales/${saleId}/receipt`}
        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
      >
        <Eye size={15} />
        Receipt
      </Link>

      {canManage && canEdit && (
        <Link
          href={`/sales/${saleId}/edit`}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
        >
          <Pencil size={14} />
          Edit
        </Link>
      )}

      {canCollectPayment && balance > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowPaymentForm(!showPaymentForm)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            <Wallet size={14} />
            Collect Payment
          </button>

          {showPaymentForm && (
            <form
              action={collectPayment}
              className="mt-2 w-full space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4"
            >
              <input type="hidden" name="saleId" value={saleId} />

              <div>
                <p className="text-xs font-semibold text-gray-600">
                  Outstanding balance
                </p>
                <p className="text-lg font-bold text-emerald-700">
                  {currency} {balance.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Amount to collect
                </label>
                <input
                  type="number"
                  name="amount"
                  required
                  min="0.01"
                  max={balance.toFixed(2)}
                  step="0.01"
                  placeholder="Enter amount"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Payment method
                </label>
                <select
                  name="method"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="" disabled>
                    Select payment method
                  </option>
                  <option value="CASH">Cash</option>
                  <option value="MOBILE_MONEY">Mobile Money</option>
                  <option value="CARD">Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Transaction reference (optional)
                </label>
                <input
                  name="reference"
                  maxLength={200}
                  placeholder="Transaction reference"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Notes (optional)
                </label>
                <textarea
                  name="notes"
                  maxLength={500}
                  rows={2}
                  placeholder="Additional payment notes..."
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Confirm Payment
                </button>

                <button
                  type="button"
                  onClick={() => setShowPaymentForm(false)}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {canManage && (
        <>
          <button
            type="button"
            onClick={() => setShowVoidForm(!showVoidForm)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
          >
            <Ban size={14} />
            {hasPayments ? "Refund & Void" : "Void Sale"}
          </button>

          {showVoidForm && (
            <form
              action={refundAndVoidSale}
              className="mt-2 w-full space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-4"
            >
              <input type="hidden" name="saleId" value={saleId} />

              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Reason for voiding
                </label>
                <textarea
                  name="reason"
                  required
                  minLength={3}
                  maxLength={500}
                  rows={2}
                  placeholder="Enter the reason for this action..."
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-red-400"
                />
              </div>

              {hasPayments && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      Refund payment method
                    </label>
                    <select
                      name="refundMethod"
                      required
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                      defaultValue=""
                    >
                      <option value="" disabled>
                        Select refund method
                      </option>
                      <option value="CASH">Cash</option>
                      <option value="MOBILE_MONEY">Mobile Money</option>
                      <option value="CARD">Card</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-700">
                      Refund reference (optional)
                    </label>
                    <input
                      name="reference"
                      maxLength={200}
                      placeholder="Transaction reference"
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Confirm {hasPayments ? "Refund & Void" : "Void"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowVoidForm(false)}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
