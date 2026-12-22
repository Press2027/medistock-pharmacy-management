
"use client";

import { useMemo, useState } from "react";
import {
  createExpense,
  updateExpense,
  deleteExpense,
} from "./actions";

const categories = [
  "RENT",
  "SALARIES",
  "UTILITIES",
  "TRANSPORT",
  "SUPPLIES",
  "MAINTENANCE",
  "MARKETING",
  "OTHER",
] as const;

const paymentMethods = [
  "CASH",
  "MOBILE_MONEY",
  "CARD",
  "BANK_TRANSFER",
  "OTHER",
] as const;

type ExpenseRecord = {
  id: string;
  title: string;
  description: string | null;
  amount: string;
  category: string;
  paymentMethod: string;
  reference: string | null;
  expenseDate: string;
  recordedBy: string;
};

type Props = {
  expenses: ExpenseRecord[];
  canManage: boolean;
  today: string;
  currency: string;
};

function formatAmount(value: string | number, currency: string) {
  return `${currency} ${Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function categoryLabel(value: string) {
  return value.replaceAll("_", " ");
}

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

export default function ExpensesManager({
  expenses,
  canManage,
  today,
  currency,
}: Props) {
  const [showCreate, setShowCreate] = useState(false);
  const [editingExpense, setEditingExpense] =
    useState<ExpenseRecord | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filteredExpenses = useMemo(() => {
    return expenses.filter((expense) => {
      const matchesSearch =
        expense.title.toLowerCase().includes(search.toLowerCase()) ||
        (expense.reference || "").toLowerCase().includes(search.toLowerCase()) ||
        expense.recordedBy.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === "ALL" ||
        expense.category === categoryFilter;

      const matchesFrom =
        !dateFrom || expense.expenseDate >= dateFrom;

      const matchesTo =
        !dateTo || expense.expenseDate <= dateTo;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [expenses, search, categoryFilter, dateFrom, dateTo]);

  const totalExpenses = filteredExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  );

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("ALL");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Expenses</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {formatAmount(totalExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Based on current filters
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Expense Records</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {filteredExpenses.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Matching transactions
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Categories</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {new Set(filteredExpenses.map((item) => item.category)).size}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Categories represented
          </p>
        </div>
      </div>

      {/* Heading and create button */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-800">
            Expense Records
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Track operational costs and payment records.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => {
              setEditingExpense(null);
              setShowCreate((current) => !current);
            }}
            className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            {showCreate ? "Close Form" : "+ Add Expense"}
          </button>
        )}
      </div>

      {/* Create form */}
      {canManage && showCreate && (
        <section className="rounded-xl border border-teal-200 bg-white p-5 sm:p-6">
          <h3 className="mb-5 text-lg font-bold text-slate-800">
            Record New Expense
          </h3>

          <form action={createExpense} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Expense Title *</label>
                <input
                  name="title"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="e.g. Monthly rent"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Amount *</label>
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="0.00"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Category *</label>
                <select name="category" required className={inputClass}>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Payment Method *</label>
                <select
                  name="paymentMethod"
                  required
                  className={inputClass}
                >
                  {paymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {categoryLabel(method)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Expense Date *</label>
                <input
                  name="expenseDate"
                  type="date"
                  required
                  defaultValue={today}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Reference</label>
                <input
                  name="reference"
                  maxLength={100}
                  placeholder="Receipt or transaction reference"
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Description</label>
                <textarea
                  name="description"
                  rows={3}
                  maxLength={500}
                  placeholder="Additional expense details..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Save Expense
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Edit form */}
      {canManage && editingExpense && (
        <section className="rounded-xl border border-amber-200 bg-white p-5 sm:p-6">
          <h3 className="mb-5 text-lg font-bold text-slate-800">
            Edit Expense
          </h3>

          <form action={updateExpense} className="space-y-4">
            <input
              type="hidden"
              name="expenseId"
              value={editingExpense.id}
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Expense Title *</label>
                <input
                  name="title"
                  required
                  minLength={2}
                  maxLength={120}
                  defaultValue={editingExpense.title}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Amount *</label>
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  defaultValue={editingExpense.amount}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Category *</label>
                <select
                  name="category"
                  required
                  defaultValue={editingExpense.category}
                  className={inputClass}
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {categoryLabel(category)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Payment Method *</label>
                <select
                  name="paymentMethod"
                  required
                  defaultValue={editingExpense.paymentMethod}
                  className={inputClass}
                >
                  {paymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {categoryLabel(method)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Expense Date *</label>
                <input
                  name="expenseDate"
                  type="date"
                  required
                  defaultValue={editingExpense.expenseDate}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Reference</label>
                <input
                  name="reference"
                  maxLength={100}
                  defaultValue={editingExpense.reference || ""}
                  className={inputClass}
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Description</label>
                <textarea
                  name="description"
                  rows={3}
                  maxLength={500}
                  defaultValue={editingExpense.description || ""}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                Update Expense
              </button>
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filters */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="mb-4 font-semibold text-slate-800">
          Filter Expenses
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelClass}>Search</label>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Title, reference, recorder..."
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Category</label>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className={inputClass}
            >
              <option value="ALL">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {categoryLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>From Date</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>To Date</label>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setDateTo(event.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={clearFilters}
          className="mt-4 text-sm font-semibold text-teal-700 hover:text-teal-900"
        >
          Clear Filters
        </button>
      </section>

      {/* Expense table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-[950px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-4">Date</th>
                <th className="px-4 py-4">Expense</th>
                <th className="px-4 py-4">Category</th>
                <th className="px-4 py-4">Payment</th>
                <th className="px-4 py-4 text-right">Amount</th>
                <th className="px-4 py-4">Recorded By</th>
                {canManage && (
                  <th className="px-4 py-4">Actions</th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredExpenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {formatDate(expense.expenseDate)}
                  </td>

                  <td className="max-w-64 px-4 py-4">
                    <p className="font-semibold text-slate-800">
                      {expense.title}
                    </p>
                    {expense.description && (
                      <p className="mt-1 text-xs text-slate-500">
                        {expense.description}
                      </p>
                    )}
                    {expense.reference && (
                      <p className="mt-1 text-xs text-slate-400">
                        Ref: {expense.reference}
                      </p>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {categoryLabel(expense.category)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {categoryLabel(expense.paymentMethod)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-slate-800">
                    {formatAmount(expense.amount, currency)}
                  </td>

                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">
                    {expense.recordedBy}
                  </td>

                  {canManage && (
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreate(false);
                            setEditingExpense(expense);
                          }}
                          className="font-semibold text-teal-700 hover:text-teal-900"
                        >
                          Edit
                        </button>

                        <form
                          action={deleteExpense}
                          onSubmit={(event) => {
                            if (
                              !window.confirm(
                                `Delete "${expense.title}"? This action cannot be undone.`
                              )
                            ) {
                              event.preventDefault();
                            }
                          }}
                        >
                          <input
                            type="hidden"
                            name="expenseId"
                            value={expense.id}
                          />
                          <button
                            type="submit"
                            className="font-semibold text-red-600 hover:text-red-800"
                          >
                            Delete
                          </button>
                        </form>
                      </div>
                    </td>
                  )}
                </tr>
              ))}

              {filteredExpenses.length === 0 && (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="px-4 py-12 text-center text-slate-500"
                  >
                    No expense records match your filters.
                  </td>
                </tr>
              )}
            </tbody>

            {filteredExpenses.length > 0 && (
              <tfoot className="border-t-2 border-slate-200 bg-slate-50">
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-4 text-right font-bold text-slate-700"
                  >
                    Filtered Total
                  </td>
                  <td className="px-4 py-4 text-right font-bold text-slate-900">
                    {formatAmount(totalExpenses, currency)}
                  </td>
                  <td colSpan={canManage ? 2 : 1} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
