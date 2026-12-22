"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createSale, updateSale } from "./actions";
import { ShoppingCart, Plus, Minus, Trash2, List, LayoutGrid } from "lucide-react";
import { moneyToCents, formatMoney, calculateLineTotal } from "@/lib/sales-calculations";
import { calculateCheckoutTotals } from "@/lib/checkout-calculations";
import {
  cacheOfflineCatalogue,
  getOfflineIdentity,
  queueOfflineTransaction,
  type OfflineSalePayload,
  type PaymentMethod,
} from "@/lib/offline/database";

type BatchOption = {
  quantityAvailable: number;
  sellingPrice: number;
};

type MedicineOption = {
  id: string;
  name: string;
  sku: string;
  available: number;
  batches: BatchOption[];
};

type CustomerOption = {
  id: string;
  name: string;
  phone: string | null;
};

type CartItem = MedicineOption & {
  quantity: number;
};

type InitialItem = {
  medicineId: string;
  quantity: number;
};

type SalesCartProps = {
  customers?: CustomerOption[];
  medicines: MedicineOption[];
  saleId?: string;
  initialItems?: InitialItem[];
  initialPaymentMethod?: string;
  initialDiscount?: number;
  currency?: string;
};


export default function SalesCart({
  medicines,
  customers = [],
  saleId,
  initialItems = [],
  initialPaymentMethod = "CASH",
  initialDiscount = 0,
  currency = "SSP",
}: SalesCartProps) {
  const formatCurrency = (cents: number) =>
    `${currency} ${formatMoney(cents)}`;
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [medicineSearch, setMedicineSearch] = useState("");
  const [medicineView, setMedicineView] = useState<"list" | "grid">("list");
  const [quantity, setQuantity] = useState(1);

  const [cart, setCart] = useState<CartItem[]>(() =>
    initialItems.flatMap((initial) => {
      const medicine = medicines.find(
        (item) => item.id === initial.medicineId
      );

      return medicine
        ? [{ ...medicine, quantity: initial.quantity }]
        : [];
    })
  );

  const [discount, setDiscount] = useState(
    String(initialDiscount)
  );

  const [amountReceived, setAmountReceived] = useState("");
  const [offlineSaving, setOfflineSaving] = useState(false);
  const [offlineSavedId, setOfflineSavedId] = useState("");
  const offlineSubmitRef = useRef(false);

  useEffect(() => {
    if (saleId || !navigator.onLine) return;

    void cacheOfflineCatalogue(medicines, customers).catch((error) => {
      console.error("Could not cache the offline POS catalogue:", error);
    });
  }, [customers, medicines, saleId]);

  const selectedMedicine = medicines.find(
    (medicine) => medicine.id === selectedId
  );

  const filteredMedicines = medicines.filter((medicine) => {
    const search = medicineSearch.trim().toLowerCase();

    return (
      !search ||
      medicine.name.toLowerCase().includes(search) ||
      medicine.sku.toLowerCase().includes(search)
    );
  });

  const selectedPrices = selectedMedicine?.batches.map(
    (batch) => moneyToCents(batch.sellingPrice)
  ) ?? [];

  const lowestSelectedPrice = selectedPrices.length
    ? Math.min(...selectedPrices)
    : 0;

  const highestSelectedPrice = selectedPrices.length
    ? Math.max(...selectedPrices)
    : 0;

  const {
    subtotalCents,
    discountCents,
    estimatedTotalCents,
    receivedCents,
    balanceCents,
  } = calculateCheckoutTotals(
    cart.reduce(
      (sum, item) => sum + calculateLineTotal(item),
      0
    ),
    discount,
    amountReceived
  );

  function addToCart() {
    if (
      !selectedMedicine ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      return;
    }

    const existing = cart.find(
      (item) => item.id === selectedMedicine.id
    );

    const newQuantity = (existing?.quantity || 0) + quantity;

    if (newQuantity > selectedMedicine.available) {
      alert(
        `Only ${selectedMedicine.available} units are available.`
      );
      return;
    }

    if (existing) {
      setCart((current) =>
        current.map((item) =>
          item.id === selectedMedicine.id
            ? { ...item, quantity: newQuantity }
            : item
        )
      );
    } else {
      setCart((current) => [
        ...current,
        { ...selectedMedicine, quantity },
      ]);
    }

    setSelectedId("");
    setQuantity(1);
  }

  function updateQuantity(id: string, newQuantity: number) {
    if (!Number.isInteger(newQuantity) || newQuantity < 1) return;

    setCart((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              quantity: Math.min(newQuantity, item.available),
            }
          : item
      )
    );
  }

  function removeItem(id: string) {
    setCart((current) => current.filter((item) => item.id !== id));
  }

  function clearCart() {
    if (cart.length === 0) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove all medicines from this cart?"
    );

    if (confirmed) {
      setCart([]);
      setSelectedId("");
      setQuantity(1);
    }
  }


  async function handleCheckoutSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    // Preserve the existing server-action checkout when online.
    if (navigator.onLine) return;

    event.preventDefault();

    if (saleId) {
      alert("Editing an existing sale requires an internet connection.");
      return;
    }

    if (offlineSubmitRef.current) return;

    const formData = new FormData(event.currentTarget);

    offlineSubmitRef.current = true;
    setOfflineSaving(true);
    setOfflineSavedId("");

    try {
      const identity = await getOfflineIdentity();

      if (
        !identity ||
        !["ADMIN", "MANAGER", "CASHIER"].includes(identity.role)
      ) {
        throw new Error(
          "No eligible employee identity is stored on this device. Open the POS online first."
        );
      }

      let items: OfflineSalePayload["items"];

      try {
        items = JSON.parse(
          String(formData.get("items") || "[]")
        ) as OfflineSalePayload["items"];
      } catch {
        throw new Error("Invalid shopping cart data.");
      }

      if (
        !Array.isArray(items) ||
        items.length === 0 ||
        items.some(
          (item) =>
            !item ||
            typeof item.medicineId !== "string" ||
            !Number.isInteger(item.quantity) ||
            item.quantity <= 0
        )
      ) {
        throw new Error("Add valid medicines to the cart.");
      }

      const method = String(formData.get("paymentMethod") || "");
      const validMethods = [
        "CASH",
        "MOBILE_MONEY",
        "CARD",
        "BANK_TRANSFER",
        "OTHER",
      ];

      if (!validMethods.includes(method)) {
        throw new Error("Select a valid payment method.");
      }

      const discountValue = Number(formData.get("discount") || 0);
      const receivedValue = Number(formData.get("amountReceived"));

      if (
        !Number.isFinite(discountValue) ||
        discountValue < 0 ||
        !Number.isFinite(receivedValue) ||
        receivedValue < 0
      ) {
        throw new Error("Check the discount and amount received.");
      }

      const customerId = String(
        formData.get("customerId") || ""
      ).trim();

      const payload: OfflineSalePayload = {
        items,
        paymentMethod: method as PaymentMethod,
        discount: discountValue,
        amountReceived: receivedValue,
        ...(customerId ? { customerId } : {}),
      };

      const requestId = await queueOfflineTransaction(
        "SALE",
        payload,
        identity.userId
      );

      // Only clear the cart after IndexedDB confirms the save.
      setOfflineSavedId(requestId);
      setCart([]);
      setSelectedCustomerId("");
      setSelectedId("");
      setMedicineSearch("");
      setQuantity(1);
      setDiscount("0");
      setAmountReceived("");

      window.dispatchEvent(
        new Event("medistock:offline-queue-updated")
      );
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Could not save the offline sale."
      );
    } finally {
      offlineSubmitRef.current = false;
      setOfflineSaving(false);
    }
  }

  const formAction = saleId ? updateSale : createSale;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
      <div className="min-w-0 space-y-5">
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-800">
              Add medicines
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select an available medicine and enter the quantity.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px_auto] sm:items-end">
            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="medicine-search" className="block text-sm font-medium text-slate-700">
                  Medicine
                </label>

                <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => setMedicineView("list")}
                    aria-pressed={medicineView === "list"}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      medicineView === "list"
                        ? "bg-white text-teal-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <List size={15} />
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => setMedicineView("grid")}
                    aria-pressed={medicineView === "grid"}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      medicineView === "grid"
                        ? "bg-white text-teal-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <LayoutGrid size={15} />
                    Grid
                  </button>
                </div>
              </div>

              <input
                id="medicine-search"
                type="search"
                value={medicineSearch}
                onChange={(event) => setMedicineSearch(event.target.value)}
                placeholder="Search by medicine name or SKU..."
                aria-label="Search medicines"
                className="mb-3 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />

              <p className="mb-2 text-xs text-slate-500">
                {filteredMedicines.length} available medicine(s). Select one to add it to your cart.
              </p>

              {filteredMedicines.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                  No medicines found. Try another name or SKU.
                </div>
              ) : medicineView === "list" ? (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {filteredMedicines.map((medicine) => {
                    const prices = medicine.batches.map((batch) =>
                      moneyToCents(batch.sellingPrice)
                    );
                    const lowestPrice = Math.min(...prices);
                    const highestPrice = Math.max(...prices);
                    const isSelected = selectedId === medicine.id;

                    return (
                      <button
                        key={medicine.id}
                        type="button"
                        onClick={() => setSelectedId(medicine.id)}
                        aria-pressed={isSelected}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition ${
                          isSelected
                            ? "border-teal-500 bg-teal-50 ring-1 ring-teal-200"
                            : "border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {medicine.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            SKU: {medicine.sku}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-semibold text-slate-700">
                            {medicine.available} available
                          </p>
                          <p className="mt-1 text-xs text-teal-700">
                            {formatCurrency(lowestPrice)}
                            {lowestPrice !== highestPrice
                              ? ` - ${formatCurrency(highestPrice)}`
                              : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid max-h-96 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                  {filteredMedicines.map((medicine) => {
                    const prices = medicine.batches.map((batch) =>
                      moneyToCents(batch.sellingPrice)
                    );
                    const lowestPrice = Math.min(...prices);
                    const highestPrice = Math.max(...prices);
                    const isSelected = selectedId === medicine.id;

                    return (
                      <button
                        key={medicine.id}
                        type="button"
                        onClick={() => setSelectedId(medicine.id)}
                        aria-pressed={isSelected}
                        className={`rounded-xl border p-4 text-left transition ${
                          isSelected
                            ? "border-teal-500 bg-teal-50 ring-1 ring-teal-200"
                            : "border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm"
                        }`}
                      >
                        <p className="line-clamp-2 min-h-10 text-sm font-semibold text-slate-800">
                          {medicine.name}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          SKU: {medicine.sku}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                            {medicine.available} in stock
                          </span>
                          <span className="text-xs font-semibold text-teal-700">
                            {formatCurrency(lowestPrice)}
                            {lowestPrice !== highestPrice
                              ? ` - ${formatCurrency(highestPrice)}`
                              : ""}
                          </span>
                        </div>
                        <p className="mt-3 text-xs font-semibold text-teal-700">
                          {isSelected ? "Selected" : "Select medicine"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedMedicine && (
                <div className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">
                  <p className="font-semibold">
                    Selected: {selectedMedicine.name} - {selectedMedicine.available} units available
                  </p>
                  <p className="mt-1">
                    Selling price: {formatCurrency(lowestSelectedPrice)}
                    {lowestSelectedPrice !== highestSelectedPrice
                      ? ` - ${formatCurrency(highestSelectedPrice)}`
                      : ""}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="medicine-quantity"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Quantity
              </label>

              <input
                id="medicine-quantity"
                type="number"
                min="1"
                max={selectedMedicine?.available || undefined}
                value={quantity}
                onChange={(event) =>
                  setQuantity(Number(event.target.value))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <button
              type="button"
              onClick={addToCart}
              disabled={
                !selectedMedicine ||
                !Number.isInteger(quantity) ||
                quantity < 1
              }
              className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} />
              Add item
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-4 sm:px-5">
            <div>
              <h2 className="font-semibold text-slate-800">
                Shopping cart
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {cart.length} {cart.length === 1 ? "medicine" : "medicines"} in this order
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800">
                <ShoppingCart size={16} />
                {cart.reduce((sum, item) => sum + item.quantity, 0)} units
              </div>
              <button
                type="button"
                onClick={clearCart}
                disabled={cart.length === 0}
                className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear cart
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-5">
                    Medicine
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Avg. unit price
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Quantity
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Line total
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    Remove
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {cart.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center"
                    >
                      <div className="mx-auto flex max-w-xs flex-col items-center">
                        <div className="mb-3 rounded-full bg-slate-100 p-4 text-slate-400">
                          <ShoppingCart size={25} />
                        </div>
                        <p className="font-medium text-slate-700">
                          Your cart is empty
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Choose a medicine above to start this sale.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  cart.map((item) => {
                    const lineTotalCents = calculateLineTotal(item);
                    const averageUnitPriceCents = Math.round(
                      lineTotalCents / item.quantity
                    );

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-4 sm:px-5">
                          <p className="font-semibold text-slate-800">
                            {item.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            SKU: {item.sku}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {item.available} available
                          </p>
                        </td>

                        <td className="px-4 py-4 tabular-nums text-slate-600">
                          {formatCurrency(averageUnitPriceCents)}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex w-fit items-center gap-1 rounded-lg border border-slate-300 p-1">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              aria-label={`Decrease ${item.name} quantity`}
                              className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Minus size={15} />
                            </button>
                            <input
                              type="number"
                              min="1"
                              max={item.available}
                              value={item.quantity}
                              aria-label={`Quantity for ${item.name}`}
                              onChange={(event) => updateQuantity(item.id, Number(event.target.value))}
                              className="w-12 border-0 bg-transparent p-1 text-center text-sm font-semibold text-slate-800 outline-none focus:ring-0"
                            />
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              disabled={item.quantity >= item.available}
                              aria-label={`Increase ${item.name} quantity`}
                              className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Plus size={15} />
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-4 font-semibold tabular-nums text-slate-800">
                          {formatCurrency(lineTotalCents)}
                        </td>

                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Remove ${item.name}`}
                            title="Remove medicine"
                          >
                            <Trash2 size={17} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {cart.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3 text-sm sm:px-5">
              <span className="text-slate-500">Cart quantity</span>
              <span className="font-semibold text-slate-800">
                {cart.reduce((sum, item) => sum + item.quantity, 0)} units
              </span>
            </div>
          )}
        </section>
      </div>

      <form
        action={formAction}
        onSubmit={handleCheckoutSubmit}
        className="min-w-0 space-y-5 xl:sticky xl:top-4"
      >
        {saleId && (
          <input type="hidden" name="saleId" value={saleId} />
        )}

        <input
          type="hidden"
          name="items"
          value={JSON.stringify(
            cart.map((item) => ({
              medicineId: item.id,
              quantity: item.quantity,
            }))
          )}
        />

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4">
            <h2 className="font-semibold text-slate-800">
              Checkout details
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Confirm the customer and payment information.
            </p>

            <p className="mt-2 text-xs leading-5 text-amber-700">
              Offline sales are saved locally and remain pending until the server confirms synchronization.
            </p>

            {offlineSavedId && (
              <div
                role="status"
                className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"
              >
                <p className="font-semibold">
                  Sale saved locally — Pending Sync
                </p>
                <p>This sale is not yet finalized on the server.</p>
                <p className="mt-1 break-all">
                  Request ID: {offlineSavedId}
                </p>
              </div>
            )}
          </div>

          {!saleId && (
            <div className="mb-4">
              <label
                htmlFor="customer-select"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Customer
              </label>

              <select
                id="customer-select"
                name="customerId"
                value={selectedCustomerId}
                onChange={(event) =>
                  setSelectedCustomerId(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                <option value="">Walk-in customer</option>

                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.phone ? ` (${customer.phone})` : ""}
                  </option>
                ))}
              </select>

              <p className="mt-1.5 text-xs text-slate-500">
                Select a registered customer or leave blank for a walk-in sale.
              </p>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="payment-method"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Payment method
              </label>

              <select
                id="payment-method"
                name="paymentMethod"
                defaultValue={initialPaymentMethod}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              >
                <option value="CASH">Cash</option>
                <option value="MOBILE_MONEY">Mobile Money</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sale-discount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Discount
              </label>

              <input
                id="sale-discount"
                name="discount"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            {!saleId && (
              <div>
                <label
                  htmlFor="amount-received"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Amount received
                </label>

                <input
                  id="amount-received"
                  name="amountReceived"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={
                    amountReceived === ""
                      ? formatMoney(estimatedTotalCents)
                      : amountReceived
                  }
                  onChange={(event) =>
                    setAmountReceived(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />

                <p className="mt-1.5 text-xs text-slate-500">
                  Enter 0 for an unpaid sale or a smaller amount for a partial payment.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-4 font-semibold text-slate-800">
            Order summary
          </h2>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">
                {formatCurrency(subtotalCents)}
              </span>
            </div>

            <div className="flex justify-between gap-3 text-slate-600">
              <span>Discount</span>
              <span className="tabular-nums">
                {formatCurrency(discountCents)}
              </span>
            </div>

            <div className="flex justify-between gap-3 border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <span>Estimated total</span>
              <span className="tabular-nums">
                {formatCurrency(estimatedTotalCents)}
              </span>
            </div>

            {!saleId && (
              <>
                <div className="flex justify-between gap-3 text-slate-600">
                  <span>Amount received</span>
                  <span className="tabular-nums">
                    {formatCurrency(receivedCents)}
                  </span>
                </div>

                <div className="flex justify-between gap-3 rounded-lg bg-amber-50 px-3 py-3 font-semibold text-amber-900">
                  <span>Estimated balance</span>
                  <span className="tabular-nums">
                    {formatCurrency(balanceCents)}
                  </span>
                </div>
              </>
            )}
          </div>

          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-500">
            Prices are estimated using available batches in FEFO order.
            The server recalculates the final sale using current stock.
          </p>

          <button
            type="submit"
            disabled={
              offlineSaving ||
              cart.length === 0 ||
              discountCents > subtotalCents ||
              (!saleId &&
                (!Number.isFinite(
                  Number(amountReceived || formatMoney(estimatedTotalCents))
                ) ||
                  Number(amountReceived || formatMoney(estimatedTotalCents)) < 0))
            }
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingCart size={18} />
            {offlineSaving ? "Saving locally..." : saleId ? "Save sale changes" : "Complete sale"}
          </button>
        </section>
      </form>
    </div>
  );
}
