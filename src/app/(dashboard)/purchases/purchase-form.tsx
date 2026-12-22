"use client";

import { useState } from "react";
import { createPurchase } from "./actions";
import { Plus, Trash2 } from "lucide-react";

type MedicineOption = {
  id: string;
  name: string;
  sku: string;
};

type PurchaseLine = {
  medicineId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: string;
  unitCost: string;
};

export default function PurchaseForm({
  suppliers,
  medicines,
  currency = "SSP",
}: {
  suppliers: { id: string; name: string }[];
  medicines: MedicineOption[];
  currency?: string;
}) {
  const formatCurrency = (amount: number) =>
    `${currency} ${amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  const [items, setItems] = useState<PurchaseLine[]>([
    {
      medicineId: "",
      batchNumber: "",
      expiryDate: "",
      quantity: "1",
      unitCost: "",
    },
  ]);

  function updateItem(
    index: number,
    field: keyof PurchaseLine,
    value: string
  ) {
    setItems((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems((current) => [
      ...current,
      {
        medicineId: "",
        batchNumber: "",
        expiryDate: "",
        quantity: "1",
        unitCost: "",
      },
    ]);
  }

  function removeItem(index: number) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  const total = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity || 0) * Number(item.unitCost || 0),
    0
  );

  return (
    <form action={createPurchase} className="space-y-5">
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">
          Supplier
        </label>
        <select
          name="supplierId"
          required
          defaultValue=""
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
        >
          <option value="" disabled>
            Select supplier
          </option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
            </option>
          ))}
        </select>
      </div>

      <input type="hidden" name="itemCount" value={items.length} />

      {items.map((item, index) => (
        <div
          key={index}
          className="rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">
              Medicine #{index + 1}
            </h3>

            {items.length > 1 && (
              <button
                type="button"
                onClick={() => removeItem(index)}
                className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700"
              >
                <Trash2 size={15} />
                Remove
              </button>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Medicine
              </label>
              <select
                name="medicineId"
                required
                value={item.medicineId}
                onChange={(e) =>
                  updateItem(index, "medicineId", e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="" disabled>
                  Select medicine
                </option>
                {medicines.map((medicine) => (
                  <option key={medicine.id} value={medicine.id}>
                    {medicine.name} ({medicine.sku})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Batch Number
              </label>
              <input
                name="batchNumber"
                required
                value={item.batchNumber}
                onChange={(e) =>
                  updateItem(index, "batchNumber", e.target.value)
                }
                placeholder="e.g. PCM-2026-001"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Expiry Date
              </label>
              <input
                name="expiryDate"
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={item.expiryDate}
                onChange={(e) =>
                  updateItem(index, "expiryDate", e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Quantity
              </label>
              <input
                name="quantity"
                type="number"
                min="1"
                step="1"
                required
                value={item.quantity}
                onChange={(e) =>
                  updateItem(index, "quantity", e.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Unit Cost
              </label>
              <input
                name="unitCost"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={item.unitCost}
                onChange={(e) =>
                  updateItem(index, "unitCost", e.target.value)
                }
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
          </div>

          <p className="mt-3 text-right text-sm font-medium text-slate-600">
            Line total:{" "}
            {formatCurrency(Number(item.quantity || 0) * Number(item.unitCost || 0))}
          </p>
        </div>
      ))}

      <button
        type="button"
        onClick={addItem}
        className="flex items-center gap-2 rounded-lg border border-teal-700 px-4 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50"
      >
        <Plus size={16} />
        Add Another Medicine
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <div>
          <p className="text-sm text-slate-500">Purchase Order Total</p>
          <p className="text-2xl font-bold text-slate-800">
            {formatCurrency(total)}
          </p>
        </div>

        <button
          type="submit"
          className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
        >
          Create Purchase Order
        </button>
      </div>
    </form>
  );
}
