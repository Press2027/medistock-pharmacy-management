import Dexie, { type Table } from "dexie";

export type OfflineStatus =
  | "PENDING"
  | "SYNCING"
  | "SYNCED"
  | "CONFLICT"
  | "FAILED";

export type PaymentMethod =
  | "CASH"
  | "MOBILE_MONEY"
  | "CARD"
  | "BANK_TRANSFER"
  | "OTHER";

export type OfflineSalePayload = {
  items: {
    medicineId: string;
    quantity: number;
  }[];
  paymentMethod: PaymentMethod;
  discount: number;
  amountReceived: number;
  customerId?: string;
};

export type OfflinePaymentPayload = {
  saleId: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
};

export type OfflineStockReceiptPayload = {
  medicineId: string;
  supplierId: string;
  batchNumber: string;
  expiryDate: string;
  quantityReceived: number;
  purchasePrice: number;
  sellingPrice: number;
};

export type OfflineTransaction = {
  id: string;
  createdByUserId: string;
  type: "SALE" | "PAYMENT" | "STOCK_RECEIPT";
  payload: OfflineSalePayload | OfflinePaymentPayload | OfflineStockReceiptPayload;
  status: OfflineStatus;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  lastError?: string;
  serverResult?: {
    saleId?: string;
    receiptNumber?: string;
    batchId?: string;
    paymentId?: string;
  };
};

export type CachedMedicine = {
  id: string;
  name: string;
  sku: string;
  available: number;
  batches: {
    quantityAvailable: number;
    sellingPrice: number;
  }[];
  cachedAt: string;
};

export type CachedInventoryMedicine = {
  id: string;
  name: string;
  sku: string;
  cachedAt: string;
};

export type CachedCustomer = {
  id: string;
  name: string;
  phone: string | null;
  cachedAt: string;
};

export type CachedSupplier = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  cachedAt: string;
};

export type CachedSale = {
  id: string;
  receiptNumber: string;
  total: number;
  paid: number;
  balance: number;
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID";
  status: "COMPLETED" | "VOIDED" | "REFUNDED";
  cachedAt: string;
};


export type OfflineIdentity = {
  id: "active";
  userId: string;
  name: string;
  role: "ADMIN" | "MANAGER" | "CASHIER";
  cachedAt: string;
};
class MediStockOfflineDatabase extends Dexie {
  transactions!: Table<OfflineTransaction, string>;
  medicines!: Table<CachedMedicine, string>;
  inventoryMedicines!: Table<CachedInventoryMedicine, string>;
  customers!: Table<CachedCustomer, string>;
  suppliers!: Table<CachedSupplier, string>;
  sales!: Table<CachedSale, string>;
  identity!: Table<OfflineIdentity, string>;

  constructor() {
    super("MediStockOffline");

    this.version(1).stores({
      transactions: "id, type, status, createdAt, updatedAt",
      medicines: "id, sku, name",
      customers: "id, name",
      sales: "id, receiptNumber, updatedAt",
    });

    this.version(2).stores({
      transactions: "id, type, status, createdAt, updatedAt, createdByUserId",
      medicines: "id, sku, name",
      customers: "id, name",
      sales: "id, receiptNumber, cachedAt",
      identity: "id",
    });

    this.version(3).stores({
      transactions: "id, type, status, createdAt, updatedAt, createdByUserId",
      medicines: "id, sku, name",
      customers: "id, name",
      suppliers: "id, name",
      sales: "id, receiptNumber, cachedAt",
      identity: "id",
    });

    this.version(4).stores({
      transactions: "id, type, status, createdAt, updatedAt, createdByUserId",
      medicines: "id, sku, name",
      inventoryMedicines: "id, sku, name",
      customers: "id, name",
      suppliers: "id, name",
      sales: "id, receiptNumber, cachedAt",
      identity: "id",
    });
  }
}

export const offlineDb = new MediStockOfflineDatabase();

export async function queueOfflineTransaction(
  type: OfflineTransaction["type"],
  payload: OfflineTransaction["payload"],
  createdByUserId: string
): Promise<string> {
  if (!createdByUserId) {
    throw new Error("An employee identity is required for offline transactions.");
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await offlineDb.transactions.add({
    id,
    createdByUserId,
    type,
    payload,
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
    attempts: 0,
  });

  return id;
}

export async function getPendingTransactions(userId: string) {
  return offlineDb.transactions
    .where("status")
    .anyOf(["PENDING", "FAILED"])
    .filter((transaction) => transaction.createdByUserId === userId)
    .sortBy("createdAt");
}

export async function getOfflineQueueSummary(userId: string) {
  const countStatus = (status: OfflineStatus) =>
    offlineDb.transactions
      .where("status")
      .equals(status)
      .filter((transaction) => transaction.createdByUserId === userId)
      .count();

  const [pending, syncing, synced, conflicts, failed] = await Promise.all([
    countStatus("PENDING"),
    countStatus("SYNCING"),
    countStatus("SYNCED"),
    countStatus("CONFLICT"),
    countStatus("FAILED"),
  ]);

  return { pending, syncing, synced, conflicts, failed };
}

export async function getPendingTransactionCount() {
  return offlineDb.transactions
    .where("status")
    .equals("PENDING")
    .count();
}

export async function updateOfflineTransaction(
  id: string,
  changes: Partial<Omit<OfflineTransaction, "id">>
) {
  await offlineDb.transactions.update(id, {
    ...changes,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveOfflineIdentity(
  identity: Omit<OfflineIdentity, "id" | "cachedAt">
) {
  await offlineDb.identity.put({
    id: "active",
    ...identity,
    cachedAt: new Date().toISOString(),
  });
}

export async function getOfflineIdentity() {
  return offlineDb.identity.get("active");
}

export async function clearOfflineIdentity() {
  await offlineDb.identity.delete("active");
}

export async function cacheOfflineCatalogue(
  medicines: Array<Omit<CachedMedicine, "cachedAt">>,
  customers: Array<Omit<CachedCustomer, "cachedAt">>
) {
  const cachedAt = new Date().toISOString();

  await offlineDb.transaction(
    "rw",
    offlineDb.medicines,
    offlineDb.customers,
    async () => {
      await offlineDb.medicines.clear();
      await offlineDb.customers.clear();

      if (medicines.length > 0) {
        await offlineDb.medicines.bulkPut(
          medicines.map((medicine) => ({
            ...medicine,
            cachedAt,
          }))
        );
      }

      if (customers.length > 0) {
        await offlineDb.customers.bulkPut(
          customers.map((customer) => ({
            ...customer,
            cachedAt,
          }))
        );
      }
    }
  );
}

export async function getOfflineCatalogue() {
  const [medicines, customers] = await Promise.all([
    offlineDb.medicines.toArray(),
    offlineDb.customers.toArray(),
  ]);

  return { medicines, customers };
}


export async function cacheOfflineSuppliers(
  suppliers: Array<Omit<CachedSupplier, "cachedAt">>
) {
  const cachedAt = new Date().toISOString();

  await offlineDb.suppliers.clear();

  if (suppliers.length > 0) {
    await offlineDb.suppliers.bulkPut(
      suppliers.map((supplier) => ({
        ...supplier,
        cachedAt,
      }))
    );
  }
}

export async function getOfflineSuppliers() {
  return offlineDb.suppliers.orderBy("name").toArray();
}

export async function cacheOfflineSales(
  sales: Array<Omit<CachedSale, "cachedAt">>
) {
  const cachedAt = new Date().toISOString();

  await offlineDb.sales.clear();

  if (sales.length > 0) {
    await offlineDb.sales.bulkPut(
      sales.map((sale) => ({
        ...sale,
        cachedAt,
      }))
    );
  }
}

export async function getOfflineSales() {
  return offlineDb.sales.orderBy("receiptNumber").reverse().toArray();
}

export async function getOfflineTransactions(userId: string) {
  if (!userId) return [];

  return offlineDb.transactions
    .where("createdByUserId")
    .equals(userId)
    .toArray();
}

export async function cacheOfflineInventoryMedicines(
  medicines: Array<Omit<CachedInventoryMedicine, "cachedAt">>
) {
  const cachedAt = new Date().toISOString();

  await offlineDb.inventoryMedicines.clear();

  if (medicines.length > 0) {
    await offlineDb.inventoryMedicines.bulkPut(
      medicines.map((medicine) => ({
        ...medicine,
        cachedAt,
      }))
    );
  }
}

export async function getOfflineInventoryMedicines() {
  return offlineDb.inventoryMedicines.orderBy("name").toArray();
}