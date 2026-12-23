import { connection, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";


const DATASET_NAMES = [
  "categories",
  "medicines",
  "suppliers",
  "batches",
  "purchases",
  "purchaseItems",
  "customers",
  "sales",
  "saleItems",
  "payments",
  "stockMovements",
  "refunds",
  "expenses",
  "supplierPayments",
  "auditLogs",
] as const;

type DatasetName = (typeof DATASET_NAMES)[number];
type BackupRow = Record<string, unknown>;
type BackupDatasets = Record<DatasetName, BackupRow[]>;

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_RECORDS = 50000;
const INSERT_CHUNK_SIZE = 500;

class BackupValidationError extends Error {}

function isObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function validateDatasets(value: unknown): BackupDatasets {
  if (!isObject(value)) {
    throw new BackupValidationError("The backup datasets are missing.");
  }

  const datasets = {} as BackupDatasets;
  let totalRecords = 0;

  for (const name of DATASET_NAMES) {
    const rows = value[name];

    if (!Array.isArray(rows)) {
      throw new BackupValidationError(
        `The backup dataset "${name}" is missing or invalid.`,
      );
    }

    if (!rows.every(isObject)) {
      throw new BackupValidationError(
        `The backup dataset "${name}" contains invalid records.`,
      );
    }

    totalRecords += rows.length;
    datasets[name] = rows as BackupRow[];
  }

  if (totalRecords > MAX_RECORDS) {
    throw new BackupValidationError(
      `The backup contains too many records. The maximum is ${MAX_RECORDS.toLocaleString()}.`,
    );
  }

  return datasets;
}

function requireString(
  row: BackupRow,
  field: string,
  datasetName: string,
  optional = false,
) {
  const value = row[field];

  if (optional && (value === null || value === undefined)) {
    return;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new BackupValidationError(
      `The "${datasetName}" dataset contains an invalid ${field} value.`,
    );
  }
}

function requireBoolean(
  row: BackupRow,
  field: string,
  datasetName: string,
) {
  if (typeof row[field] !== "boolean") {
    throw new BackupValidationError(
      `The "${datasetName}" dataset contains an invalid ${field} value.`,
    );
  }
}

function requireInteger(
  row: BackupRow,
  field: string,
  datasetName: string,
  minimum?: number,
) {
  const value = row[field];

  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    (minimum !== undefined && value < minimum)
  ) {
    throw new BackupValidationError(
      `The "${datasetName}" dataset contains an invalid ${field} value.`,
    );
  }
}

function requireDecimal(
  row: BackupRow,
  field: string,
  datasetName: string,
  minimum?: number,
) {
  const value = row[field];

  const decimalText =
    typeof value === "string"
      ? value.trim()
      : typeof value === "number"
        ? String(value)
        : "";

  const valid =
    ((typeof value === "number" && Number.isFinite(value)) ||
      typeof value === "string") &&
    /^-?\d+(?:\.\d{1,2})?$/.test(decimalText);

  if (!valid) {
    throw new BackupValidationError(
      `The "${datasetName}" dataset contains an invalid ${field} amount.`,
    );
  }

  const numericValue = Number(value);

  if (
    !Number.isFinite(numericValue) ||
    Math.abs(numericValue) >= 10_000_000_000 ||
    (minimum !== undefined && numericValue < minimum)
  ) {
    throw new BackupValidationError(
      `The "${datasetName}" dataset contains an out-of-range ${field} amount.`,
    );
  }
}

function requireEnum(
  row: BackupRow,
  field: string,
  allowedValues: readonly string[],
  datasetName: string,
) {
  if (
    typeof row[field] !== "string" ||
    !allowedValues.includes(row[field] as string)
  ) {
    throw new BackupValidationError(
      `The "${datasetName}" dataset contains an invalid ${field} value.`,
    );
  }
}

function validateUniqueField(
  rows: BackupRow[],
  field: string,
  datasetName: string,
  optional = false,
) {
  const values = new Set<string>();

  for (const row of rows) {
    const value = row[field];

    if (optional && (value === null || value === undefined)) {
      continue;
    }

    if (typeof value !== "string" || !value.trim()) {
      throw new BackupValidationError(
        `The "${datasetName}" dataset contains an invalid ${field} value.`,
      );
    }

    if (values.has(value)) {
      throw new BackupValidationError(
        `The "${datasetName}" dataset contains duplicate ${field} values.`,
      );
    }

    values.add(value);
  }
}

function validateRequiredFields(
  datasets: BackupDatasets,
) {
  const requiredStrings: Array<
    [DatasetName, string, boolean?]
  > = [
    ["categories", "name"],
    ["medicines", "name"],
    ["medicines", "sku"],
    ["medicines", "unit"],
    ["medicines", "categoryId"],
    ["suppliers", "name"],
    ["batches", "batchNumber"],
    ["batches", "medicineId"],
    ["batches", "supplierId"],
    ["purchases", "referenceNumber"],
    ["purchases", "supplierId"],
    ["purchases", "createdById"],
    ["purchaseItems", "purchaseId"],
    ["purchaseItems", "medicineId"],
    ["purchaseItems", "batchNumber"],
    ["customers", "name"],
    ["sales", "receiptNumber"],
    ["sales", "cashierId"],
    ["saleItems", "saleId"],
    ["saleItems", "medicineId"],
    ["saleItems", "batchId"],
    ["payments", "saleId"],
    ["payments", "receivedById"],
    ["refunds", "saleId"],
    ["refunds", "reason"],
    ["refunds", "refundedById"],
    ["stockMovements", "medicineId"],
    ["stockMovements", "userId"],
    ["expenses", "title"],
    ["expenses", "recordedById"],
    ["supplierPayments", "purchaseId"],
    ["supplierPayments", "paidById"],
    ["auditLogs", "userId"],
    ["auditLogs", "action"],
    ["auditLogs", "entityType"],
  ];

  for (const [datasetName, field, optional] of requiredStrings) {
    for (const row of datasets[datasetName]) {
      requireString(row, field, datasetName, optional);
    }
  }

  const optionalStrings: Array<[DatasetName, string]> = [
    ["categories", "description"],
    ["medicines", "genericName"],
    ["medicines", "barcode"],
    ["medicines", "manufacturer"],
    ["suppliers", "contactPerson"],
    ["suppliers", "phone"],
    ["suppliers", "email"],
    ["suppliers", "address"],
    ["customers", "phone"],
    ["customers", "email"],
    ["customers", "address"],
    ["customers", "notes"],
    ["payments", "reference"],
    ["payments", "notes"],
    ["refunds", "reference"],
    ["stockMovements", "reason"],
    ["expenses", "description"],
    ["expenses", "reference"],
    ["supplierPayments", "reference"],
    ["supplierPayments", "notes"],
    ["auditLogs", "entityId"],
  ];

  for (const [datasetName, field] of optionalStrings) {
    for (const row of datasets[datasetName]) {
      requireString(row, field, datasetName, true);
    }
  }

  const booleans: Array<[DatasetName, string]> = [
    ["medicines", "requiresPrescription"],
    ["medicines", "isActive"],
    ["suppliers", "isActive"],
    ["customers", "isActive"],
  ];

  for (const [datasetName, field] of booleans) {
    for (const row of datasets[datasetName]) {
      requireBoolean(row, field, datasetName);
    }
  }

  const integers: Array<
    [DatasetName, string, number?]
  > = [
    ["medicines", "minimumStock", 0],
    ["batches", "quantityReceived", 0],
    ["batches", "quantityAvailable", 0],
    ["purchaseItems", "quantity", 1],
    ["saleItems", "quantity", 1],
    ["stockMovements", "quantityChange"],
  ];

  for (const [datasetName, field, minimum] of integers) {
    for (const row of datasets[datasetName]) {
      requireInteger(row, field, datasetName, minimum);
    }
  }

  const decimals: Array<
    [DatasetName, string, number?]
  > = [
    ["batches", "purchasePrice", 0],
    ["batches", "sellingPrice", 0],
    ["purchases", "totalAmount", 0],
    ["purchaseItems", "unitCost", 0],
    ["purchaseItems", "lineTotal", 0],
    ["sales", "subtotal", 0],
    ["sales", "discount", 0],
    ["sales", "tax", 0],
    ["sales", "total", 0],
    ["saleItems", "unitPrice", 0],
    ["saleItems", "unitCost", 0],
    ["saleItems", "lineTotal", 0],
    ["payments", "amount", 0],
    ["refunds", "amount", 0],
    ["expenses", "amount", 0],
    ["supplierPayments", "amount", 0],
  ];

  for (const [datasetName, field, minimum] of decimals) {
    for (const row of datasets[datasetName]) {
      requireDecimal(row, field, datasetName, minimum);
    }
  }

  for (const row of datasets.purchases) {
    requireEnum(
      row,
      "status",
      ["DRAFT", "ORDERED", "RECEIVED", "CANCELLED"],
      "purchases",
    );
  }

  for (const row of datasets.sales) {
    requireEnum(
      row,
      "status",
      ["COMPLETED", "VOIDED", "REFUNDED"],
      "sales",
    );
    requireEnum(
      row,
      "paymentMethod",
      ["CASH", "MOBILE_MONEY", "CARD", "BANK_TRANSFER", "OTHER"],
      "sales",
    );
    requireEnum(
      row,
      "paymentStatus",
      ["PAID", "PARTIAL", "UNPAID"],
      "sales",
    );
  }

  for (const datasetName of [
    "payments",
    "refunds",
    "supplierPayments",
  ] as const) {
    for (const row of datasets[datasetName]) {
      requireEnum(
        row,
        "method",
        ["CASH", "MOBILE_MONEY", "CARD", "BANK_TRANSFER", "OTHER"],
        datasetName,
      );
    }
  }

  for (const row of datasets.expenses) {
    requireEnum(
      row,
      "category",
      [
        "RENT",
        "SALARIES",
        "UTILITIES",
        "TRANSPORT",
        "SUPPLIES",
        "MAINTENANCE",
        "MARKETING",
        "OTHER",
      ],
      "expenses",
    );
    requireEnum(
      row,
      "paymentMethod",
      ["CASH", "MOBILE_MONEY", "CARD", "BANK_TRANSFER", "OTHER"],
      "expenses",
    );
  }

  for (const row of datasets.stockMovements) {
    requireEnum(
      row,
      "movementType",
      [
        "PURCHASE",
        "SALE",
        "ADJUSTMENT_IN",
        "ADJUSTMENT_OUT",
        "RETURN",
        "EXPIRED",
        "DAMAGED",
      ],
      "stockMovements",
    );
  }

  validateUniqueField(datasets.categories, "name", "categories");
  validateUniqueField(datasets.medicines, "sku", "medicines");
  validateUniqueField(datasets.medicines, "barcode", "medicines", true);
  validateUniqueField(
    datasets.purchases,
    "referenceNumber",
    "purchases",
  );
  validateUniqueField(
    datasets.sales,
    "receiptNumber",
    "sales",
  );
  validateUniqueField(datasets.refunds, "saleId", "refunds");
}
function validateUniqueBatchConstraints(datasets: BackupDatasets) {
  const batchKeys = new Set<string>();
  const purchaseItemIds = new Set<string>();

  for (const batch of datasets.batches) {
    const medicineId = batch.medicineId;
    const batchNumber = batch.batchNumber;

    if (
      typeof medicineId !== "string" ||
      typeof batchNumber !== "string"
    ) {
      throw new BackupValidationError(
        'The "batches" dataset contains an invalid medicine or batch number.',
      );
    }

    const compositeKey = JSON.stringify([medicineId, batchNumber]);

    if (batchKeys.has(compositeKey)) {
      throw new BackupValidationError(
        'The "batches" dataset contains duplicate medicine and batch number combinations.',
      );
    }

    batchKeys.add(compositeKey);

    const purchaseItemId = batch.purchaseItemId;

    if (purchaseItemId !== null && purchaseItemId !== undefined) {
      if (
        typeof purchaseItemId !== "string" ||
        !purchaseItemId.trim() ||
        purchaseItemIds.has(purchaseItemId)
      ) {
        throw new BackupValidationError(
          'The "batches" dataset contains duplicate or invalid purchaseItemId values.',
        );
      }

      purchaseItemIds.add(purchaseItemId);
    }
  }
}
function getIdSet(rows: BackupRow[], datasetName: string): Set<string> {
  const ids = new Set<string>();

  for (const row of rows) {
    if (typeof row.id !== "string" || !row.id.trim()) {
      throw new BackupValidationError(
        `A record in "${datasetName}" has an invalid ID.`,
      );
    }

    if (ids.has(row.id)) {
      throw new BackupValidationError(
        `The "${datasetName}" dataset contains duplicate IDs.`,
      );
    }

    ids.add(row.id);
  }

  return ids;
}

function validateReference(
  rows: BackupRow[],
  field: string,
  validIds: Set<string>,
  datasetName: string,
  optional = false,
) {
  for (const row of rows) {
    const value = row[field];

    if (optional && (value === null || value === undefined)) {
      continue;
    }

    if (typeof value !== "string" || !validIds.has(value)) {
      throw new BackupValidationError(
        `The "${datasetName}" dataset contains an invalid ${field} reference.`,
      );
    }
  }
}

function validateRequiredDates(datasets: BackupDatasets) {
  const requiredDates: Array<[DatasetName, string]> = [
    ["categories", "createdAt"],
    ["medicines", "createdAt"],
    ["medicines", "updatedAt"],
    ["suppliers", "createdAt"],
    ["batches", "expiryDate"],
    ["batches", "createdAt"],
    ["purchases", "createdAt"],
    ["purchases", "updatedAt"],
    ["purchaseItems", "expiryDate"],
    ["customers", "createdAt"],
    ["customers", "updatedAt"],
    ["sales", "createdAt"],
    ["payments", "createdAt"],
    ["stockMovements", "createdAt"],
    ["refunds", "createdAt"],
    ["expenses", "expenseDate"],
    ["expenses", "createdAt"],
    ["expenses", "updatedAt"],
    ["supplierPayments", "createdAt"],
    ["auditLogs", "createdAt"],
  ];

  for (const [datasetName, field] of requiredDates) {
    for (const row of datasets[datasetName]) {
      const value = row[field];

      if (
        (typeof value !== "string" && typeof value !== "number") ||
        !Number.isFinite(new Date(value).getTime())
      ) {
        throw new BackupValidationError(
          `The "${datasetName}" dataset contains a missing or invalid ${field} date.`,
        );
      }
    }
  }
}
function prepareDates(
  rows: BackupRow[],
  fields: string[],
  datasetName: string,
): BackupRow[] {
  return rows.map((row) => {
    const prepared = { ...row };

    for (const field of fields) {
      const value = prepared[field];

      if (value === undefined || value === null) {
        continue;
      }

      if (typeof value !== "string" && typeof value !== "number") {
        throw new BackupValidationError(
          `The "${datasetName}" dataset contains an invalid ${field} date.`,
        );
      }

      const date = new Date(value);

      if (Number.isNaN(date.getTime())) {
        throw new BackupValidationError(
          `The "${datasetName}" dataset contains an invalid ${field} date.`,
        );
      }

      prepared[field] = date;
    }

    return prepared;
  });
}

async function insertInChunks<T>(
  rows: T[],
  insert: (chunk: T[]) => Promise<unknown>,
) {
  for (let index = 0; index < rows.length; index += INSERT_CHUNK_SIZE) {
    await insert(rows.slice(index, index + INSERT_CHUNK_SIZE));
  }
}

export async function GET() {
  await connection();
  await requireRole(["ADMIN"]);

  try {
    const {
      categories,
      medicines,
      suppliers,
      batches,
      purchases,
      purchaseItems,
      customers,
      sales,
      saleItems,
      payments,
      stockMovements,
      refunds,
      expenses,
      supplierPayments,
      auditLogs,
    } = await prisma.$transaction(
      async (tx) => {
        const [
          categories,
          medicines,
          suppliers,
          batches,
          purchases,
          purchaseItems,
          customers,
          sales,
          saleItems,
          payments,
          stockMovements,
          refunds,
          expenses,
          supplierPayments,
          auditLogs,
        ] = await Promise.all([
          tx.category.findMany(),
          tx.medicine.findMany(),
          tx.supplier.findMany(),
          tx.batch.findMany(),
          tx.purchase.findMany(),
          tx.purchaseItem.findMany(),
          tx.customer.findMany(),
          tx.sale.findMany(),
          tx.saleItem.findMany(),
          tx.payment.findMany(),
          tx.stockMovement.findMany(),
          tx.refund.findMany(),
          tx.expense.findMany(),
          tx.supplierPayment.findMany(),
          tx.auditLog.findMany(),
        ]);

        return {
          categories,
          medicines,
          suppliers,
          batches,
          purchases,
          purchaseItems,
          customers,
          sales,
          saleItems,
          payments,
          stockMovements,
          refunds,
          expenses,
          supplierPayments,
          auditLogs,
        };
      },
      {
        maxWait: 10000,
        timeout: 60000,
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    const backup = {
      format: "MEDISTOCK_BACKUP",
      version: 1,
      createdAt: new Date().toISOString(),
      description: "MediStock business-data backup",
      preservedSeparately: [
        "Employee accounts and passwords",
        "Pharmacy settings",
      ],
      datasets: {
        categories,
        medicines,
        suppliers,
        batches,
        purchases,
        purchaseItems,
        customers,
        sales,
        saleItems,
        payments,
        stockMovements,
        refunds,
        expenses,
        supplierPayments,
        auditLogs,
      },
    };

    const totalRecords = Object.values(backup.datasets).reduce(
      (total, rows) => total + rows.length,
      0,
    );

    if (totalRecords > MAX_RECORDS) {
      return NextResponse.json(
        {
          error: `This backup contains ${totalRecords.toLocaleString()} records. The maximum supported is ${MAX_RECORDS.toLocaleString()}.`,
        },
        { status: 413 },
      );
    }

    const backupJson = JSON.stringify(backup, null, 2);
    const backupSize = new TextEncoder().encode(backupJson).byteLength;

    if (backupSize > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error: `This backup exceeds the ${Math.round(MAX_FILE_SIZE / 1024 / 1024)} MB backup limit. Reduce the amount of stored data before exporting.`,
        },
        { status: 413 },
      );
    }

    const timestamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-");

    return new NextResponse(backupJson, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition":
          `attachment; filename="medistock-backup-${timestamp}.json"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("MediStock JSON backup failed:", error);

    return NextResponse.json(
      { error: "The business-data backup could not be generated." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  await connection();

  // Authorization must remain outside the catch block.
  const admin = await requireRole(["ADMIN"]);

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const confirmation = formData.get("confirmation");

    if (confirmation !== "RESTORE") {
      return NextResponse.json(
        { error: 'Type RESTORE in the confirmation field to continue.' },
        { status: 400 },
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a MediStock JSON backup file." },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "The backup file is empty or exceeds the 20 MB limit." },
        { status: 400 },
      );
    }

    let parsed: unknown;

    try {
      parsed = JSON.parse(await file.text());
    } catch {
      throw new BackupValidationError(
        "The selected file is not valid JSON.",
      );
    }

    if (
      !isObject(parsed) ||
      parsed.format !== "MEDISTOCK_BACKUP" ||
      parsed.version !== 1
    ) {
      throw new BackupValidationError(
        "This is not a supported MediStock backup file.",
      );
    }

    const datasets = validateDatasets(parsed.datasets);

    validateRequiredFields(datasets);
    validateRequiredDates(datasets);
    validateUniqueBatchConstraints(datasets);

    const ids = {
      categories: getIdSet(datasets.categories, "categories"),
      medicines: getIdSet(datasets.medicines, "medicines"),
      suppliers: getIdSet(datasets.suppliers, "suppliers"),
      batches: getIdSet(datasets.batches, "batches"),
      purchases: getIdSet(datasets.purchases, "purchases"),
      purchaseItems: getIdSet(datasets.purchaseItems, "purchaseItems"),
      customers: getIdSet(datasets.customers, "customers"),
      sales: getIdSet(datasets.sales, "sales"),
      saleItems: getIdSet(datasets.saleItems, "saleItems"),
      payments: getIdSet(datasets.payments, "payments"),
      stockMovements: getIdSet(datasets.stockMovements, "stockMovements"),
      refunds: getIdSet(datasets.refunds, "refunds"),
      expenses: getIdSet(datasets.expenses, "expenses"),
      supplierPayments: getIdSet(datasets.supplierPayments, "supplierPayments"),
      auditLogs: getIdSet(datasets.auditLogs, "auditLogs"),
    };

    // Check every business-data relationship before deleting anything.
    validateReference(
      datasets.medicines,
      "categoryId",
      ids.categories,
      "medicines",
    );

    validateReference(
      datasets.batches,
      "medicineId",
      ids.medicines,
      "batches",
    );
    validateReference(
      datasets.batches,
      "supplierId",
      ids.suppliers,
      "batches",
    );
    validateReference(
      datasets.batches,
      "purchaseItemId",
      ids.purchaseItems,
      "batches",
      true,
    );

    validateReference(
      datasets.purchases,
      "supplierId",
      ids.suppliers,
      "purchases",
    );

    validateReference(
      datasets.purchaseItems,
      "purchaseId",
      ids.purchases,
      "purchaseItems",
    );
    validateReference(
      datasets.purchaseItems,
      "medicineId",
      ids.medicines,
      "purchaseItems",
    );

    validateReference(
      datasets.sales,
      "customerId",
      ids.customers,
      "sales",
      true,
    );

    validateReference(
      datasets.saleItems,
      "saleId",
      ids.sales,
      "saleItems",
    );
    validateReference(
      datasets.saleItems,
      "medicineId",
      ids.medicines,
      "saleItems",
    );
    validateReference(
      datasets.saleItems,
      "batchId",
      ids.batches,
      "saleItems",
    );

    validateReference(
      datasets.payments,
      "saleId",
      ids.sales,
      "payments",
    );

    validateReference(
      datasets.refunds,
      "saleId",
      ids.sales,
      "refunds",
    );

    validateReference(
      datasets.stockMovements,
      "medicineId",
      ids.medicines,
      "stockMovements",
    );
    validateReference(
      datasets.stockMovements,
      "batchId",
      ids.batches,
      "stockMovements",
      true,
    );

    validateReference(
      datasets.supplierPayments,
      "purchaseId",
      ids.purchases,
      "supplierPayments",
    );

    // Employee accounts are intentionally not part of the backup.
    // Every referenced employee must still exist in the current database.
    const referencedUserIds = new Set<string>();

    const userReferenceFields: Array<
      [DatasetName, string]
    > = [
      ["purchases", "createdById"],
      ["sales", "cashierId"],
      ["payments", "receivedById"],
      ["stockMovements", "userId"],
      ["refunds", "refundedById"],
      ["expenses", "recordedById"],
      ["supplierPayments", "paidById"],
      ["auditLogs", "userId"],
    ];

    for (const [datasetName, field] of userReferenceFields) {
      for (const row of datasets[datasetName]) {
        const userId = row[field];

        if (typeof userId !== "string" || !userId.trim()) {
          throw new BackupValidationError(
            `The "${datasetName}" dataset contains an invalid employee reference.`,
          );
        }

        referencedUserIds.add(userId);
      }
    }

    const existingUsers = await prisma.user.findMany({
      where: { id: { in: [...referencedUserIds] } },
      select: { id: true },
    });

    const existingUserIds = new Set(
      existingUsers.map((user) => user.id),
    );

    for (const userId of referencedUserIds) {
      if (!existingUserIds.has(userId)) {
        throw new BackupValidationError(
          "This backup refers to an employee account that does not exist in the current database. Restore was not started.",
        );
      }
    }

    // Convert serialized dates back into Date objects.
    const prepared = {
      categories: prepareDates(
        datasets.categories,
        ["createdAt"],
        "categories",
      ),
      medicines: prepareDates(
        datasets.medicines,
        ["createdAt", "updatedAt"],
        "medicines",
      ),
      suppliers: prepareDates(
        datasets.suppliers,
        ["createdAt"],
        "suppliers",
      ),
      batches: prepareDates(
        datasets.batches,
        ["expiryDate", "createdAt"],
        "batches",
      ),
      purchases: prepareDates(
        datasets.purchases,
        ["createdAt", "updatedAt"],
        "purchases",
      ),
      purchaseItems: prepareDates(
        datasets.purchaseItems,
        ["expiryDate"],
        "purchaseItems",
      ),
      customers: prepareDates(
        datasets.customers,
        ["createdAt", "updatedAt"],
        "customers",
      ),
      sales: prepareDates(
        datasets.sales,
        ["createdAt"],
        "sales",
      ),
      saleItems: datasets.saleItems,
      payments: prepareDates(
        datasets.payments,
        ["createdAt"],
        "payments",
      ),
      stockMovements: prepareDates(
        datasets.stockMovements,
        ["createdAt"],
        "stockMovements",
      ),
      refunds: prepareDates(
        datasets.refunds,
        ["createdAt"],
        "refunds",
      ),
      expenses: prepareDates(
        datasets.expenses,
        ["expenseDate", "createdAt", "updatedAt"],
        "expenses",
      ),
      supplierPayments: prepareDates(
        datasets.supplierPayments,
        ["createdAt"],
        "supplierPayments",
      ),
      auditLogs: prepareDates(
        datasets.auditLogs,
        ["createdAt"],
        "auditLogs",
      ),
    };

    await prisma.$transaction(
      async (tx) => {
        // Delete dependent records first. Employee accounts and settings
        // are deliberately preserved.
        await tx.offlineSyncRequest.deleteMany();
                await tx.passwordResetToken.deleteMany();
await tx.auditLog.deleteMany();
        await tx.supplierPayment.deleteMany();
        await tx.refund.deleteMany();
        await tx.payment.deleteMany();
        await tx.saleItem.deleteMany();
        await tx.stockMovement.deleteMany();
        await tx.expense.deleteMany();
        await tx.sale.deleteMany();
        await tx.batch.deleteMany();
        await tx.purchaseItem.deleteMany();
        await tx.purchase.deleteMany();
        await tx.medicine.deleteMany();
        await tx.customer.deleteMany();
        await tx.supplier.deleteMany();
        await tx.category.deleteMany();

        // Insert parent records before records that reference them.
        await insertInChunks(prepared.categories, (chunk) =>
          tx.category.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.suppliers, (chunk) =>
          tx.supplier.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.customers, (chunk) =>
          tx.customer.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.medicines, (chunk) =>
          tx.medicine.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.purchases, (chunk) =>
          tx.purchase.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.purchaseItems, (chunk) =>
          tx.purchaseItem.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.batches, (chunk) =>
          tx.batch.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.sales, (chunk) =>
          tx.sale.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.saleItems, (chunk) =>
          tx.saleItem.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.payments, (chunk) =>
          tx.payment.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.refunds, (chunk) =>
          tx.refund.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.stockMovements, (chunk) =>
          tx.stockMovement.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.expenses, (chunk) =>
          tx.expense.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.supplierPayments, (chunk) =>
          tx.supplierPayment.createMany({
            data: chunk as never[],
          }),
        );

        await insertInChunks(prepared.auditLogs, (chunk) =>
          tx.auditLog.createMany({
            data: chunk.map((row) => ({
              ...row,
              details:
                row.details === null || row.details === undefined
                  ? Prisma.DbNull
                  : row.details,
            })) as never[],
          }),
        );

        await tx.auditLog.create({
          data: {
            userId: admin.userId,
            action: "DATA_RESTORED",
            entityType: "SYSTEM",
            details: {
              description: "Business data restored from a JSON backup.",
              restoredAt: new Date().toISOString(),
            },
          },
        });
      },
      {
        maxWait: 10000,
        timeout: 60000,
      },
    );

    return NextResponse.json({
      success: true,
      message:
        "Business data was restored successfully. Employee accounts and pharmacy settings were preserved.",
    });
  } catch (error) {
    if (error instanceof BackupValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 },
      );
    }

    console.error("MediStock backup restore failed:", error);

    return NextResponse.json(
      {
        error:
          "The backup could not be restored. The database transaction was rolled back, so existing business data was not partially replaced.",
      },
      { status: 500 },
    );
  }
}
