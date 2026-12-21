"use client";

import { useMemo, useState } from "react";

type StockMovement = {
  id: string;
  medicine: string;
  sku: string;
  unit: string;
  batchNumber: string;
  user: string;
  email: string;
  movementType: string;
  quantityChange: number;
  reason: string;
  createdAt: string;
};

type Props = {
  movements: StockMovement[];
};

const movementTypes = [
  "PURCHASE",
  "SALE",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
  "RETURN",
  "EXPIRED",
  "DAMAGED",
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Africa/Juba",
  }).format(new Date(value));
}

export default function StockMovementsTable({ movements }: Props) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filteredMovements = useMemo(() => {
    const term = search.toLowerCase().trim();

    return movements.filter((movement) => {
      const matchesSearch =
        !term ||
        movement.medicine.toLowerCase().includes(term) ||
        movement.sku.toLowerCase().includes(term) ||
        movement.batchNumber.toLowerCase().includes(term) ||
        movement.user.toLowerCase().includes(term) ||
        movement.email.toLowerCase().includes(term) ||
        movement.reason.toLowerCase().includes(term);

      const matchesType =
        typeFilter === "ALL" ||
        movement.movementType === typeFilter;

      const movementDate = movement.createdAt.slice(0, 10);
      const matchesFrom = !dateFrom || movementDate >= dateFrom;
      const matchesTo = !dateTo || movementDate <= dateTo;

      return matchesSearch && matchesType && matchesFrom && matchesTo;
    });
  }, [movements, search, typeFilter, dateFrom, dateTo]);

  const totalIn = filteredMovements
    .filter((item) => item.quantityChange > 0)
    .reduce((sum, item) => sum + item.quantityChange, 0);

  const totalOut = filteredMovements
    .filter((item) => item.quantityChange < 0)
    .reduce((sum, item) => sum + Math.abs(item.quantityChange), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Movements</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {filteredMovements.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Stock In</p>
          <p className="mt-2 text-2xl font-bold text-green-700">
            +{totalIn.toLocaleString()}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Stock Out</p>
          <p className="mt-2 text-2xl font-bold text-red-700">
            -{totalOut.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-slate-800">
          Filter Stock Movements
        </h2>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search medicine, batch, employee..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
          />

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ALL">All Movement Types</option>
            {movementTypes.map((type) => (
              <option key={type} value={type}>
                {type.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            aria-label="From date"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            aria-label="To date"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setTypeFilter("ALL");
            setDateFrom("");
            setDateTo("");
          }}
          className="mt-3 text-sm font-medium text-teal-700 hover:underline"
        >
          Clear filters
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-800">
            Movement Records
          </h2>
          <span className="text-xs text-slate-500">
            Latest 500 records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Date & Time</th>
                <th className="px-5 py-3">Medicine</th>
                <th className="px-5 py-3">Batch</th>
                <th className="px-5 py-3">Movement</th>
                <th className="px-5 py-3">Quantity</th>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Reason</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredMovements.map((movement) => (
                <tr key={movement.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {formatDate(movement.createdAt)}
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-medium text-slate-800">
                      {movement.medicine}
                    </p>
                    <p className="text-xs text-slate-500">
                      SKU: {movement.sku}
                    </p>
                  </td>

                  <td className="px-5 py-4 text-slate-600">
                    {movement.batchNumber}
                  </td>

                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {movement.movementType.replaceAll("_", " ")}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 font-semibold">
                    <span
                      className={
                        movement.quantityChange > 0
                          ? "text-green-700"
                          : movement.quantityChange < 0
                            ? "text-red-700"
                            : "text-slate-600"
                      }
                    >
                      {movement.quantityChange > 0 ? "+" : ""}
                      {movement.quantityChange.toLocaleString()}{" "}
                      {movement.unit}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-medium text-slate-800">
                      {movement.user}
                    </p>
                    <p className="text-xs text-slate-500">
                      {movement.email}
                    </p>
                  </td>

                  <td className="max-w-xs px-5 py-4 text-slate-600">
                    {movement.reason || "-"}
                  </td>
                </tr>
              ))}

              {filteredMovements.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    No stock movements match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}