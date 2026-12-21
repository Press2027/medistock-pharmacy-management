"use client";

import { useState } from "react";
import { CalendarDays, Download, Printer } from "lucide-react";

type ReportsFiltersProps = {
  reportId?: string;
  period?: string;
  startDate?: string;
  endDate?: string;
};

export default function ReportsFilters({
  reportId = "reports-content",
  period = "month",
  startDate = "",
  endDate = "",
}: ReportsFiltersProps) {
  const [selectedPeriod, setSelectedPeriod] = useState(period);

  const exportCsv = () => {
    const report = document.getElementById(reportId);

    if (!report) {
      alert("Report content could not be found.");
      return;
    }

    const tables = Array.from(report.querySelectorAll("table"));

    if (tables.length === 0) {
      alert("No report data is available to export.");
      return;
    }

    const escapeCsv = (value: string) =>
      `"${value.replace(/"/g, '""').replace(/\s+/g, " ").trim()}"`;

    const rows: string[] = [
      escapeCsv("MediStock Report"),
      escapeCsv(`Generated: ${new Date().toLocaleString()}`),
      "",
    ];

    tables.forEach((table, index) => {
      const heading =
        table.previousElementSibling?.tagName === "H2"
          ? table.previousElementSibling.textContent?.trim()
          : table.closest("section")?.querySelector("h2")?.textContent?.trim();

      if (index > 0) rows.push("");

      if (heading) {
        rows.push(escapeCsv(heading));
      }

      table.querySelectorAll("tr").forEach((row) => {
        const cells = Array.from(row.querySelectorAll("th, td")).map(
          (cell) => escapeCsv(cell.textContent || "")
        );

        rows.push(cells.join(","));
      });
    });

    const blob = new Blob(["\uFEFF" + rows.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `medistock-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 no-print">
        <form
          action="/reports"
          method="GET"
          className="flex flex-wrap items-center gap-2"
        >
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <CalendarDays size={17} className="text-slate-500" />

            <select
              name="period"
              value={selectedPeriod}
              onChange={(event) => setSelectedPeriod(event.target.value)}
              className="bg-transparent text-sm text-slate-700 outline-none"
            >
              <option value="today">Today</option>
              <option value="week">Last 7 days</option>
              <option value="month">This month</option>
              <option value="custom">Custom range</option>
            </select>
          </div>

          {selectedPeriod === "custom" && (
            <>
              <input
                type="date"
                name="startDate"
                defaultValue={startDate}
                required
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />

              <input
                type="date"
                name="endDate"
                defaultValue={endDate}
                min={startDate || undefined}
                required
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </>
          )}

          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            Apply
          </button>
        </form>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download size={16} />
          Export CSV
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          <Printer size={16} />
          Print / PDF
        </button>
      </div>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          #${reportId},
          #${reportId} * {
            visibility: visible !important;
          }

          #${reportId} {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          #${reportId} .hidden {
            display: none !important;
          }

          .no-print {
            display: none !important;
          }

          @page {
            size: A4;
            margin: 12mm;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          tr,
          section {
            break-inside: avoid;
          }
        }
      `}</style>
    </>
  );
}
