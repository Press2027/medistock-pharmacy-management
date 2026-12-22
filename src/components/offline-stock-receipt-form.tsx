"use client";

import { useEffect, useState } from "react";
import { PackagePlus } from "lucide-react";
import {
  getOfflineIdentity,
  getOfflineInventoryMedicines,
  getOfflineSuppliers,
  queueOfflineTransaction,
  type CachedInventoryMedicine,
  type CachedSupplier,
} from "@/lib/offline/database";

type StockReceiptFormData = {
  medicineId: string;
  supplierId: string;
  batchNumber: string;
  expiryDate: string;
  quantityReceived: number;
  purchasePrice: number;
  sellingPrice: number;
};

type OfflineStockReceiptFormProps = {
  receiveStock: (formData: FormData) => void | Promise<void>;
  medicines: Array<Omit<CachedInventoryMedicine, "cachedAt">>;
  suppliers: Array<Omit<CachedSupplier, "cachedAt">>;
};

export default function OfflineStockReceiptForm({
  receiveStock,
  medicines: initialMedicines,
  suppliers: initialSuppliers,
}: OfflineStockReceiptFormProps) {
  const [medicines, setMedicines] = useState(initialMedicines);
  const [suppliers, setSuppliers] = useState(initialSuppliers);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadOfflineLists() {
      try {
        const [cachedMedicines, cachedSuppliers] = await Promise.all([
          getOfflineInventoryMedicines(),
          getOfflineSuppliers(),
        ]);

        if (!active) return;

        if (cachedMedicines.length > 0) {
          setMedicines(
            cachedMedicines.map(({ id, name, sku }) => ({ id, name, sku }))
          );
        }

        if (cachedSuppliers.length > 0) {
          setSuppliers(
            cachedSuppliers.map(({ id, name, contactPerson, phone }) => ({
              id,
              name,
              contactPerson,
              phone,
            }))
          );
        }
      } catch (error) {
        console.error("Could not load offline stock receipt lists:", error);
      }
    }

    void loadOfflineLists();

    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    // Preserve the existing server action whenever the browser is online.
    if (navigator.onLine) {
      return;
    }

    event.preventDefault();

    const form = event.currentTarget;

    if (submitting) return;

    setMessage("");
    setSubmitting(true);

    try {
      const identity = await getOfflineIdentity();

      if (!identity || !["ADMIN", "MANAGER"].includes(identity.role)) {
        throw new Error(
          "An offline administrator or manager identity is required. Connect while signed in with an authorized account first."
        );
      }

      if (medicines.length === 0 || suppliers.length === 0) {
        throw new Error(
          "No cached medicines or suppliers are available. Connect to the server to refresh these lists first."
        );
      }

      const formData = new FormData(form);

      const data: StockReceiptFormData = {
        medicineId: String(formData.get("medicineId") ?? ""),
        supplierId: String(formData.get("supplierId") ?? ""),
        batchNumber: String(formData.get("batchNumber") ?? "").trim(),
        expiryDate: String(formData.get("expiryDate") ?? ""),
        quantityReceived: Number(formData.get("quantityReceived")),
        purchasePrice: Number(formData.get("purchasePrice")),
        sellingPrice: Number(formData.get("sellingPrice")),
      };

      if (
        !medicines.some((medicine) => medicine.id === data.medicineId) ||
        !suppliers.some((supplier) => supplier.id === data.supplierId)
      ) {
        throw new Error(
          "Select a medicine and supplier from the cached lists."
        );
      }

      if (!data.batchNumber) {
        throw new Error("Batch number is required.");
      }

      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.expiryDate)) {
        throw new Error("Enter a valid expiry date.");
      }

      const expiryDate = new Date(`${data.expiryDate}T00:00:00.000Z`);

      if (
        Number.isNaN(expiryDate.getTime()) ||
        expiryDate.toISOString().slice(0, 10) !== data.expiryDate ||
        data.expiryDate <= new Date().toISOString().slice(0, 10)
      ) {
        throw new Error("The batch expiry date must be in the future.");
      }

      if (
        !Number.isSafeInteger(data.quantityReceived) ||
        data.quantityReceived <= 0
      ) {
        throw new Error("Quantity received must be a positive whole number.");
      }

      if (
        !Number.isFinite(data.purchasePrice) ||
        !Number.isFinite(data.sellingPrice) ||
        data.purchasePrice <= 0 ||
        data.sellingPrice <= 0
      ) {
        throw new Error("Enter valid positive purchase and selling prices.");
      }

      if (data.sellingPrice < data.purchasePrice) {
        throw new Error(
          "Selling price should not be lower than purchase price."
        );
      }

      await queueOfflineTransaction(
        "STOCK_RECEIPT",
        data,
        identity.userId
      );

      form.reset();

      window.dispatchEvent(
        new CustomEvent("medistock:offline-queue-updated")
      );

      setMessage(
        "Stock receipt saved on this device and is pending synchronization. Server stock has not been updated yet."
      );
      setMessageType("success");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save the offline stock receipt."
      );
      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {medicines.length === 0 || suppliers.length === 0 ? (
        <div className="mb-4 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
          {medicines.length === 0 && (
            <p>No cached medicines are available for offline stock receiving.</p>
          )}
          {suppliers.length === 0 && (
            <p>No cached suppliers are available for offline stock receiving.</p>
          )}
          <p className="mt-1">
            Connect to the server to load and cache the active medicine and
            supplier lists.
          </p>
        </div>
      ) : null}

      <form
        action={receiveStock}
        onSubmit={handleSubmit}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div>
          <label className="mb-1 block text-sm font-medium">
            Medicine *
          </label>
          <select
            name="medicineId"
            required
            className="w-full rounded-lg border p-2.5"
            defaultValue=""
          >
            <option value="" disabled>Select medicine</option>
            {medicines.map((medicine) => (
              <option key={medicine.id} value={medicine.id}>
                {medicine.name} ({medicine.sku})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Supplier *
          </label>
          <select
            name="supplierId"
            required
            className="w-full rounded-lg border p-2.5"
            defaultValue=""
          >
            <option value="" disabled>Select supplier</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Batch Number *
          </label>
          <input
            name="batchNumber"
            required
            maxLength={100}
            className="w-full rounded-lg border p-2.5"
            placeholder="e.g. BATCH-001"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Expiry Date *
          </label>
          <input
            name="expiryDate"
            type="date"
            required
            min={new Date().toISOString().slice(0, 10)}
            className="w-full rounded-lg border p-2.5"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Quantity Received *
          </label>
          <input
            name="quantityReceived"
            type="number"
            min="1"
            step="1"
            required
            className="w-full rounded-lg border p-2.5"
            placeholder="e.g. 500"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Purchase Price per Unit *
          </label>
          <input
            name="purchasePrice"
            type="number"
            min="0.01"
            step="0.01"
            required
            className="w-full rounded-lg border p-2.5"
            placeholder="e.g. 0.50"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">
            Selling Price per Unit *
          </label>
          <input
            name="sellingPrice"
            type="number"
            min="0.01"
            step="0.01"
            required
            className="w-full rounded-lg border p-2.5"
            placeholder="e.g. 0.75"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <PackagePlus size={18} />
            {submitting ? "Saving..." : "Receive Stock"}
          </button>
        </div>
      </form>

      {message && (
        <p
          role="status"
          className={`mt-4 rounded-lg p-3 text-sm ${
            messageType === "success"
              ? "bg-teal-50 text-teal-800"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message}
        </p>
      )}
    </>
  );
}