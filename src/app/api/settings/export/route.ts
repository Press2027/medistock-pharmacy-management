import { NextRequest, NextResponse , connection } from "next/server";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";


type ExportRow = Record<string, unknown>;

type Dataset = {
  name: string;
  rows: unknown[];
};

function safeValue(value: unknown): string | number | boolean | Date | null {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) return value;

  if (typeof value === "string") {
    return /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value === "bigint") return value.toString();

  if (typeof value === "object") {
    const object = value as Record<string, unknown>;

    if (typeof object.toJSON === "function") {
      const jsonValue = object.toJSON();
      if (
        typeof jsonValue === "string" ||
        typeof jsonValue === "number"
      ) {
        return safeValue(jsonValue);
      }
    }

    return JSON.stringify(value);
  }

  return String(value);
}

function getRows(dataset: Dataset): ExportRow[] {
  return dataset.rows as ExportRow[];
}

function csvEscape(value: unknown): string {
  const safe = safeValue(value);

  if (safe === null) return "";

  const text =
    safe instanceof Date
      ? safe.toISOString()
      : String(safe);

  return `"${text.replace(/"/g, '""')}"`;
}

async function getDatasets(): Promise<Dataset[]> {
  const [
    users,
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
    auditLogs,
    pharmacySettings,
    refunds,
    expenses,
    supplierPayments,
    offlineSyncRequests,
  ] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.category.findMany(),
    prisma.medicine.findMany(),
    prisma.supplier.findMany(),
    prisma.batch.findMany(),
    prisma.purchase.findMany(),
    prisma.purchaseItem.findMany(),
    prisma.customer.findMany(),
    prisma.sale.findMany(),
    prisma.saleItem.findMany(),
    prisma.payment.findMany(),
    prisma.stockMovement.findMany(),
    prisma.auditLog.findMany(),
    prisma.pharmacySettings.findMany(),
    prisma.refund.findMany(),
    prisma.expense.findMany(),
    prisma.supplierPayment.findMany(),
    prisma.offlineSyncRequest.findMany(),
  ]);

  return [
    { name: "Users", rows: users },
    { name: "Categories", rows: categories },
    { name: "Medicines", rows: medicines },
    { name: "Suppliers", rows: suppliers },
    { name: "Batches", rows: batches },
    { name: "Purchases", rows: purchases },
    { name: "PurchaseItems", rows: purchaseItems },
    { name: "Customers", rows: customers },
    { name: "Sales", rows: sales },
    { name: "SaleItems", rows: saleItems },
    { name: "Payments", rows: payments },
    { name: "StockMovements", rows: stockMovements },
    { name: "AuditLogs", rows: auditLogs },
    { name: "PharmacySettings", rows: pharmacySettings },
    { name: "Refunds", rows: refunds },
    { name: "Expenses", rows: expenses },
    { name: "SupplierPayments", rows: supplierPayments },
    { name: "OfflineSyncRequests", rows: offlineSyncRequests },
  ];
}

export async function GET(request: NextRequest) {
  await connection();

    try {
    await requireRole(["ADMIN"]);

    const format = request.nextUrl.searchParams.get("format");

    if (format !== "xlsx" && format !== "csv") {
      return NextResponse.json(
        { error: "Unsupported export format." },
        { status: 400 },
      );
    }

    const datasets = await getDatasets();
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();

      workbook.creator = "MediStock";
      workbook.created = new Date();
      workbook.subject = "MediStock database data export";

      for (const dataset of datasets) {
        const worksheet = workbook.addWorksheet(dataset.name);
        const rows = getRows(dataset);

        if (rows.length === 0) {
          worksheet.addRow(["No records"]);
          continue;
        }

        const columns = Object.keys(rows[0]);

        worksheet.columns = columns.map((key) => ({
          header: key,
          key,
          width: Math.min(Math.max(key.length + 4, 16), 35),
        }));

        for (const row of rows) {
          const output: Record<string, unknown> = {};

          for (const column of columns) {
            output[column] = safeValue(row[column]);
          }

          worksheet.addRow(output);
        }

        worksheet.getRow(1).font = { bold: true };
        worksheet.views = [{ state: "frozen", ySplit: 1 }];
        worksheet.autoFilter = {
          from: { row: 1, column: 1 },
          to: { row: 1, column: columns.length },
        };
      }

      const buffer = await workbook.xlsx.writeBuffer();

      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            `attachment; filename="medistock-export-${timestamp}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const zip = new JSZip();

    for (const dataset of datasets) {
      const rows = getRows(dataset);

      if (rows.length === 0) {
        zip.file(`${dataset.name}.csv`, "No records\r\n");
        continue;
      }

      const columns = Object.keys(rows[0]);
      const lines = [
        columns.map(csvEscape).join(","),
        ...rows.map((row) =>
          columns.map((column) => csvEscape(row[column])).join(","),
        ),
      ];

      zip.file(
        `${dataset.name}.csv`,
        "\uFEFF" + lines.join("\r\n") + "\r\n",
      );
    }

    const buffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition":
          `attachment; filename="medistock-csv-export-${timestamp}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("MediStock export failed:", error);

    return NextResponse.json(
      { error: "The export could not be generated. Please try again." },
      { status: 500 },
    );
  }
}