
"use client";

type InventoryRow = {
  name: string;
  sku: string;
  category: string;
  unit: string;
  totalStock: number;
  minimumStock: number;
  status: string;
};

export default function InventoryActions({
  rows,
}: {
  rows: InventoryRow[];
}) {
  function printInventory() {
    window.print();
  }

  function downloadCSV() {
    const headers = [
      "Medicine",
      "SKU",
      "Category",
      "Available Stock",
      "Unit",
      "Minimum Stock",
      "Status",
    ];

    const csvRows = rows.map((item) => [
      item.name,
      item.sku,
      item.category,
      item.totalStock,
      item.unit,
      item.minimumStock,
      item.status,
    ]);

    const escapeCSV = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...csvRows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `medistock-inventory-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-wrap gap-3 print:hidden">
      <button
        type="button"
        onClick={printInventory}
        className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        Print Inventory
      </button>

      <button
        type="button"
        onClick={downloadCSV}
        className="flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
      >
        Download CSV
      </button>
    </div>
  );
}
