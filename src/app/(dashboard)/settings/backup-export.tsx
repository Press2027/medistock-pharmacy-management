
import {
  Download,
  FileArchive,
  FileSpreadsheet,
  Database,
} from "lucide-react";

export default function BackupExport() {
  return (
    <section className="max-w-3xl rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
            <Download size={24} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">Data Export</h2>
            <p className="text-sm text-slate-500">
              Download your pharmacy records for reporting and safekeeping.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-6">
        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-1 shrink-0 text-green-700" size={22} />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Excel Workbook (.xlsx)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                One workbook containing separate worksheets for all 18 data categories.
              </p>
            </div>
          </div>
          <a
            href="/api/settings/export?format=xlsx"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Download size={16} />
            Export Excel
          </a>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <FileArchive className="mt-1 shrink-0 text-amber-700" size={22} />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                CSV Archive (.zip)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Separate CSV files for each data category, packaged in one ZIP file.
              </p>
            </div>
          </div>
          <a
            href="/api/settings/export?format=csv"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Download size={16} />
            Export CSV
          </a>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-blue-200 bg-blue-50/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Database className="mt-1 shrink-0 text-blue-700" size={22} />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Full Database Backup (.sql)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Complete PostgreSQL backup containing database structure,
                relationships, indexes, constraints, and records.
              </p>
            </div>
          </div>
          <a
            href="/api/settings/backup"
            className="relative z-10 inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 sm:w-auto"
          >
            <Download size={16} />
            Download SQL Backup
          </a>
        </div>

        <p className="text-xs text-slate-500">
          Exports include business records and operational data. Employee
          password hashes are excluded from Excel and CSV exports. Full SQL
          backups include database records, including authentication data.
          Exporting does not modify or delete database records.
        </p>
      </div>
    </section>
  );
}