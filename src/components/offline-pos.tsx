"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getOfflineCatalogue,
  getOfflineSales,
  getOfflineTransactions,
  getOfflineIdentity,
  queueOfflineTransaction,
  type CachedMedicine,
  type CachedCustomer,
  type CachedSale,
  type OfflinePaymentPayload,
  type OfflineSalePayload,
  type PaymentMethod,
} from "@/lib/offline/database";
import { formatMoney, moneyToCents } from "@/lib/sales-calculations";
import { synchronizePendingTransactions } from "@/lib/offline/sync";

type CartItem = {
  medicine: CachedMedicine;
  quantity: number;
};

const paymentMethods: PaymentMethod[] = [
  "CASH",
  "MOBILE_MONEY",
  "CARD",
  "BANK_TRANSFER",
  "OTHER",
];

export default function OfflinePos() {
  const [medicines, setMedicines] = useState<CachedMedicine[]>([]);
  const [customers, setCustomers] = useState<CachedCustomer[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [identityName, setIdentityName] = useState("");
  const [identityAvailable, setIdentityAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [discount, setDiscount] = useState("0");
  const [amountReceived, setAmountReceived] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [requestId, setRequestId] = useState("");

  const [offlineSales, setOfflineSales] = useState<CachedSale[]>([]);
  const [selectedPaymentSaleId, setSelectedPaymentSaleId] = useState("");
  const [offlinePaymentAmount, setOfflinePaymentAmount] = useState("");
  const [offlinePaymentMethod, setOfflinePaymentMethod] =
    useState<PaymentMethod>("CASH");
  const [offlinePaymentReference, setOfflinePaymentReference] = useState("");
  const [offlinePaymentNotes, setOfflinePaymentNotes] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState("");

  const handleSync = useCallback(async () => {
    if (syncing) return;

    if (!navigator.onLine) {
      setSyncMessage("You are offline. Reconnect before synchronizing.");
      return;
    }

    setSyncing(true);
    setSyncMessage("");

    try {
      const identity = await getOfflineIdentity();

      if (!identity || !["ADMIN", "MANAGER", "CASHIER"].includes(identity.role)) {
        throw new Error("No eligible employee identity is available on this device.");
      }

      const result = await synchronizePendingTransactions(identity.userId);

      setSyncMessage(
        `Sync finished: ${result.synced} synced, ${result.conflicts} conflicts, ${result.failed} failed, ${result.deferred} still processing.`
      );
    } catch (error) {
      setSyncMessage(
        error instanceof Error
          ? error.message
          : "Could not synchronize pending transactions."
      );
    } finally {
      setSyncing(false);
    }
  }, [syncing]);

  useEffect(() => {
    const handleOnline = () => {
      void handleSync();
    };

    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, [handleSync]);

  useEffect(() => {
    let active = true;

    async function loadOfflineData() {
      try {
        const [catalogue, identity, cachedSales] = await Promise.all([
          getOfflineCatalogue(),
          getOfflineIdentity(),
          getOfflineSales(),
        ]);

        if (!active) return;

        setMedicines(catalogue.medicines);
        setCustomers(catalogue.customers);
        setOfflineSales(cachedSales);

        if (
          identity &&
          ["ADMIN", "MANAGER", "CASHIER"].includes(identity.role)
        ) {
          setIdentityAvailable(true);
          setIdentityName(identity.name);
        }
      } catch (error) {
        console.error("Could not load offline POS data:", error);
        if (active) setMessage("Could not read the locally saved catalogue.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadOfflineData();

    return () => {
      active = false;
    };
  }, []);

  const filteredMedicines = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return medicines;

    return medicines.filter(
      (medicine) =>
        medicine.name.toLowerCase().includes(term) ||
        medicine.sku.toLowerCase().includes(term)
    );
  }, [medicines, search]);

  const subtotalCents = useMemo(
    () =>
      cart.reduce((total, item) => {
        let remaining = item.quantity;
        let lineTotal = 0;

        for (const batch of item.medicine.batches) {
          if (remaining <= 0) break;

          const quantity = Math.min(
            remaining,
            batch.quantityAvailable
          );

          lineTotal += quantity * moneyToCents(batch.sellingPrice);
          remaining -= quantity;
        }

        return total + lineTotal;
      }, 0),
    [cart]
  );

  const discountCents = moneyToCents(
    Math.max(0, Number(discount) || 0)
  );

  const totalCents = Math.max(0, subtotalCents - discountCents);

  const receivedCents =
    amountReceived.trim() === ""
      ? totalCents
      : moneyToCents(Math.max(0, Number(amountReceived) || 0));

  const balanceCents = Math.max(0, totalCents - receivedCents);

  function addMedicine(medicine: CachedMedicine) {
    if (medicine.available <= 0) {
      setMessage("This medicine has no cached available stock.");
      return;
    }

    setCart((current) => {
      const existing = current.find(
        (item) => item.medicine.id === medicine.id
      );

      if (existing) {
        if (existing.quantity >= medicine.available) {
          setMessage("Quantity exceeds cached available stock.");
          return current;
        }

        return current.map((item) =>
          item.medicine.id === medicine.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...current, { medicine, quantity: 1 }];
    });

    setMessage("");
  }

  function changeQuantity(medicineId: string, value: number) {
    setCart((current) =>
      current.map((item) => {
        if (item.medicine.id !== medicineId) return item;

        return {
          ...item,
          quantity: Math.min(
            item.medicine.available,
            Math.max(1, value)
          ),
        };
      })
    );
  }

  function removeMedicine(medicineId: string) {
    setCart((current) =>
      current.filter((item) => item.medicine.id !== medicineId)
    );
  }

  async function saveOfflineSale() {
    if (saving) return;

    if (!identityAvailable) {
      setMessage(
        "No eligible employee identity is cached. Open the POS online first."
      );
      return;
    }

    if (cart.length === 0) {
      setMessage("Add at least one medicine.");
      return;
    }

    const discountValue = Number(discount);
    const receivedValue =
      amountReceived.trim() === ""
        ? totalCents / 100
        : Number(amountReceived);

    if (
      !Number.isFinite(discountValue) ||
      discountValue < 0 ||
      discountCents > subtotalCents
    ) {
      setMessage("Enter a valid discount not exceeding the subtotal.");
      return;
    }

    if (
      !Number.isFinite(receivedValue) ||
      receivedValue < 0 ||
      receivedValue * 100 > totalCents + 0.001
    ) {
      setMessage("Amount received cannot exceed the estimated total.");
      return;
    }

    const payload: OfflineSalePayload = {
      items: cart.map((item) => ({
        medicineId: item.medicine.id,
        quantity: item.quantity,
      })),
      paymentMethod,
      discount: discountValue,
      amountReceived: receivedValue,
      ...(customerId ? { customerId } : {}),
    };

    setSaving(true);
    setMessage("");
    setRequestId("");

    try {
      const identity = await getOfflineIdentity();

      if (
        !identity ||
        !["ADMIN", "MANAGER", "CASHIER"].includes(identity.role)
      ) {
        throw new Error("Employee identity is unavailable on this device.");
      }

      const id = await queueOfflineTransaction(
        "SALE",
        payload,
        identity.userId
      );

      setRequestId(id);
      setCart([]);
      setCustomerId("");
      setDiscount("0");
      setAmountReceived("");
      setMessage("Sale saved locally. It is waiting for server synchronization.");

      window.dispatchEvent(
        new Event("medistock:offline-queue-updated")
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save the offline sale."
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveOfflinePayment() {
    if (savingPayment) return;

    if (!identityAvailable) {
      setPaymentMessage("An eligible employee identity is not cached.");
      return;
    }

    const selectedSale = offlineSales.find(
      (sale) => sale.id === selectedPaymentSaleId
    );

    if (
      !selectedSale ||
      selectedSale.status !== "COMPLETED" ||
      selectedSale.balance <= 0
    ) {
      setPaymentMessage("Select a completed sale with an outstanding balance.");
      return;
    }

    const amountValue = Number(offlinePaymentAmount);
    const amountCents = moneyToCents(amountValue);

    if (
      !Number.isFinite(amountValue) ||
      amountValue <= 0 ||
      amountCents <= 0
    ) {
      setPaymentMessage("Enter a valid payment amount greater than zero.");
      return;
    }

    setSavingPayment(true);
    setPaymentMessage("");
    setPaymentRequestId("");

    try {
      const identity = await getOfflineIdentity();

      if (
        !identity ||
        !["ADMIN", "MANAGER", "CASHIER"].includes(identity.role)
      ) {
        throw new Error("Employee identity is unavailable on this device.");
      }

      // Include every previously queued payment for this sale.
      // The cached balance does not automatically change after synchronization.
      const transactions = await getOfflineTransactions(identity.userId);

      const alreadyQueuedCents = transactions.reduce((sum, transaction) => {
        if (transaction.type !== "PAYMENT") {
          return sum;
        }

        const payload = transaction.payload as OfflinePaymentPayload;

        if (payload.saleId !== selectedSale.id) {
          return sum;
        }
        return sum + moneyToCents(payload.amount);
      }, 0);

      const remainingEstimatedCents =
        moneyToCents(selectedSale.balance) - alreadyQueuedCents;

      if (remainingEstimatedCents <= 0) {
        throw new Error(
          "The cached outstanding balance is already covered by queued payments. Refresh the sales cache online before recording another payment."
        );
      }

      if (amountCents > remainingEstimatedCents) {
        throw new Error(
          `Payment exceeds the remaining estimated balance of ${formatMoney(remainingEstimatedCents)}.`
        );
      }

      const payload: OfflinePaymentPayload = {
        saleId: selectedSale.id,
        amount: amountValue,
        method: offlinePaymentMethod,
        ...(offlinePaymentReference.trim()
          ? { reference: offlinePaymentReference.trim() }
          : {}),
        ...(offlinePaymentNotes.trim()
          ? { notes: offlinePaymentNotes.trim() }
          : {}),
      };

      const id = await queueOfflineTransaction(
        "PAYMENT",
        payload,
        identity.userId
      );

      setPaymentRequestId(id);
      setOfflinePaymentAmount("");
      setOfflinePaymentReference("");
      setOfflinePaymentNotes("");

      setPaymentMessage(
        "Payment saved locally. It is waiting for server synchronization."
      );

      window.dispatchEvent(
        new Event("medistock:offline-queue-updated")
      );
    } catch (error) {
      setPaymentMessage(
        error instanceof Error
          ? error.message
          : "Could not save the offline payment."
      );
    } finally {
      setSavingPayment(false);
    }
  }
  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        Loading locally saved pharmacy data...
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
        <p className="font-semibold text-amber-900">
          Offline checkout — Pending Sync
        </p>
        <p className="mt-1 text-sm leading-6 text-amber-800">
          Employee: {identityName || "No employee identity available"}.
          Prices and stock shown here are cached estimates. The server
          must validate the sale before it is finalized.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">
              Pending transaction synchronization
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Sync queued sales and payments when you have a connection.
              Sign in with the original employee account if requested.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleSync()}
            disabled={syncing || !identityAvailable || !navigator.onLine}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {syncing ? "Synchronizing..." : "Sync pending transactions"}
          </button>
        </div>

        {syncMessage && (
          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            {syncMessage}
          </p>
        )}
      </div>

      {!identityAvailable && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          An eligible employee identity was not found on this device.
          Connect to the internet and open the POS before using offline checkout.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Cached medicine catalogue
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {medicines.length} medicines saved on this device.
            </p>
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search medicine name or SKU..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />

          <div className="max-h-[440px] space-y-2 overflow-y-auto">
            {filteredMedicines.map((medicine) => {
              const prices = medicine.batches.map((batch) =>
                moneyToCents(batch.sellingPrice)
              );

              const lowestPrice = prices.length
                ? Math.min(...prices)
                : 0;

              return (
                <div
                  key={medicine.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {medicine.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      SKU: {medicine.sku}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Cached stock: {medicine.available} · From{" "}
                      {formatMoney(lowestPrice)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => addMedicine(medicine)}
                    disabled={!identityAvailable || medicine.available <= 0}
                    className="shrink-0 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              );
            })}

            {filteredMedicines.length === 0 && (
              <p className="py-6 text-center text-sm text-slate-500">
                No cached medicines found.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-900">
            Offline sale
          </h2>

          <div className="space-y-3">
            {cart.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">
                Your offline cart is empty.
              </p>
            ) : (
              cart.map((item) => (
                <div
                  key={item.medicine.id}
                  className="rounded-lg border border-slate-200 p-3"
                >
                  <div className="flex justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.medicine.name}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeMedicine(item.medicine.id)}
                      className="text-xs font-medium text-red-600"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-3">
                    <label className="text-xs text-slate-600">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={item.medicine.available}
                      value={item.quantity}
                      onChange={(event) =>
                        changeQuantity(
                          item.medicine.id,
                          Number(event.target.value)
                        )
                      }
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Customer
            </label>
            <select
              value={customerId}
              onChange={(event) => setCustomerId(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="">Walk-in customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                  {customer.phone ? ` — ${customer.phone}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Payment method
            </label>
            <select
              value={paymentMethod}
              onChange={(event) =>
                setPaymentMethod(event.target.value as PaymentMethod)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              {paymentMethods.map((method) => (
                <option key={method} value={method}>
                  {method.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Discount
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Amount received
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={
                  amountReceived === ""
                    ? formatMoney(totalCents)
                    : amountReceived
                }
                onChange={(event) =>
                  setAmountReceived(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatMoney(subtotalCents)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span>{formatMoney(discountCents)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900">
              <span>Estimated total</span>
              <span>{formatMoney(totalCents)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Estimated balance</span>
              <span>{formatMoney(balanceCents)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={saveOfflineSale}
            disabled={
              saving ||
              !identityAvailable ||
              cart.length === 0 ||
              discountCents > subtotalCents
            }
            className="w-full rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving locally..." : "Save sale — Pending Sync"}
          </button>

          {message && (
            <p
              role="status"
              className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"
            >
              {message}
            </p>
          )}

          {requestId && (
            <div className="break-all rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
              <p className="font-semibold">Local transaction saved</p>
              <p>Request ID: {requestId}</p>
              <p>Not yet finalized by the server.</p>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Collect an outstanding payment
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Record a payment against a previously cached completed sale.
            The payment remains Pending Sync until the server accepts it.
          </p>
        </div>

        {offlineSales.filter(
          (sale) =>
            sale.status === "COMPLETED" &&
            sale.balance > 0
        ).length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            No cached completed sales with outstanding balances were found.
            Open the Sales page while online to refresh this list.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Sale
              </label>
              <select
                value={selectedPaymentSaleId}
                onChange={(event) => {
                  setSelectedPaymentSaleId(event.target.value);
                  setPaymentMessage("");
                  setPaymentRequestId("");
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">Select a sale</option>
                {offlineSales
                  .filter(
                    (sale) =>
                      sale.status === "COMPLETED" &&
                      sale.balance > 0
                  )
                  .map((sale) => (
                    <option key={sale.id} value={sale.id}>
                      {sale.receiptNumber} — Balance: {formatMoney(moneyToCents(sale.balance))}
                    </option>
                  ))}
              </select>
            </div>

            {selectedPaymentSaleId && (() => {
              const selectedSale = offlineSales.find(
                (sale) => sale.id === selectedPaymentSaleId
              );

              return selectedSale ? (
                <div className="sm:col-span-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  Cached outstanding balance:{" "}
                  <strong>{formatMoney(moneyToCents(selectedSale.balance))}</strong>
                  <p className="mt-1 text-xs">
                    This is an estimate. Other queued payments may reduce
                    the amount available for collection.
                  </p>
                </div>
              ) : null;
            })()}

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Payment amount
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={offlinePaymentAmount}
                onChange={(event) => setOfflinePaymentAmount(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Payment method
              </label>
              <select
                value={offlinePaymentMethod}
                onChange={(event) =>
                  setOfflinePaymentMethod(event.target.value as PaymentMethod)
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Reference (optional)
              </label>
              <input
                type="text"
                maxLength={200}
                value={offlinePaymentReference}
                onChange={(event) =>
                  setOfflinePaymentReference(event.target.value)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Notes (optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={offlinePaymentNotes}
                onChange={(event) => setOfflinePaymentNotes(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={saveOfflinePayment}
          disabled={
            savingPayment ||
            !identityAvailable ||
            !selectedPaymentSaleId ||
            offlineSales.length === 0
          }
          className="w-full rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {savingPayment ? "Saving payment locally..." : "Save payment — Pending Sync"}
        </button>

        {paymentMessage && (
          <p
            role="status"
            className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"
          >
            {paymentMessage}
          </p>
        )}

        {paymentRequestId && (
          <div className="break-all rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            <p className="font-semibold">Payment saved locally</p>
            <p>Request ID: {paymentRequestId}</p>
            <p>Not yet finalized by the server.</p>
          </div>
        )}
      </div>
      <p className="text-xs leading-5 text-slate-500">
        Offline catalogue data may be outdated. The server rechecks current
        stock, batch prices, permissions and payment limits during synchronization.
      </p>
    </section>
  );
}