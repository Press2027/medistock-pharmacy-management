"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  FileJson,
  FileSpreadsheet,
  LoaderCircle,
  Upload,
} from "lucide-react";

export default function BackupExport() {
  const [file, setFile] = useState<File | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [isRestoring, setIsRestoring] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);

  async function handleRestore(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!file || !file.name.toLowerCase().endsWith(".json")) {
      setError("Choose a valid JSON backup file first.");
      return;
    }

    if (confirmation !== "RESTORE") {
      setError("Type RESTORE exactly to confirm the operation.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("confirmation", confirmation);

    setIsRestoring(true);

    try {
      const response = await fetch("/api/settings/backup", {
        method: "POST",
        body: formData,
      });

      let result: { message?: string; error?: string } = {};

      try {
        result = (await response.json()) as {
          message?: string;
          error?: string;
        };
      } catch {
        // Keep the fallback message when the server does not return JSON.
      }

      if (!response.ok) {
        throw new Error(
          result.error || result.message || "The backup could not be restored."
        );
      }

      setMessage(
        result.message ||
          "Backup restored successfully. Business records have been replaced."
      );
      setFile(null);
      setConfirmation("");
      setFileInputKey((current) => current + 1);
    } catch (restoreError) {
      setError(
        restoreError instanceof Error
          ? restoreError.message
          : "An unexpected error occurred while restoring the backup."
      );
    } finally {
      setIsRestoring(false);
    }
  }

  return (
    <section className="max-w-3xl rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-teal-50 p-3 text-teal-700">
            <Download size={24} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">Data Export and Backup</h2>
            <p className="text-sm text-slate-500">
              Export records for reporting or download and restore a business-data backup.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-6">
        <div className="flex flex-col gap-4 rounded-lg border border-teal-200 bg-teal-50/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <FileJson className="mt-1 shrink-0 text-teal-700" size={22} />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Restorable Business Backup (.json)
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Includes pharmacy business records and transaction relationships.
                Employee accounts and pharmacy settings are preserved separately.
              </p>
            </div>
          </div>
          <a
            href="/api/settings/backup"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Download size={16} />
            Download Backup
          </a>
        </div>

        <form
          onSubmit={handleRestore}
          className="space-y-4 rounded-lg border border-amber-200 bg-amber-50/30 p-4"
        >
          <div className="flex items-start gap-3">
            <Upload className="mt-1 shrink-0 text-amber-700" size={22} />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Restore Business Backup
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Upload a JSON backup previously downloaded from MediStock. The restore
                replaces current business records; employee accounts, passwords, roles,
                and pharmacy settings are kept.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-100/60 p-3">
            <div className="flex items-start gap-2 text-amber-900">
              <AlertTriangle className="mt-0.5 shrink-0" size={18} />
              <p className="text-xs">
                <strong>Important:</strong> This operation replaces the current medicines,
                stock, sales, purchases, customers, suppliers, payments, expenses, and
                related business records. Download and securely store a current backup
                before continuing. Do not close this page while restoration is running.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="backup-file"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Select JSON backup file
            </label>
            <input
              key={fileInputKey}
              id="backup-file"
              name="file"
              type="file"
              accept=".json,application/json"
              required
              disabled={isRestoring}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setMessage("");
                setError("");
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
            />
            <p className="mt-1 text-xs text-slate-500">
              Maximum file size: 20 MB. Only MediStock JSON backups are accepted.
            </p>
          </div>

          <div>
            <label
              htmlFor="restore-confirmation"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Type <span className="font-bold">RESTORE</span> to confirm
            </label>
            <input
              id="restore-confirmation"
              type="text"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={isRestoring}
              autoComplete="off"
              placeholder="Type RESTORE"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {message && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"
            >
              <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={isRestoring || !file || confirmation !== "RESTORE"}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {isRestoring ? (
              <>
                <LoaderCircle className="animate-spin" size={16} />
                Restoring backup...
              </>
            ) : (
              <>
                <Upload size={16} />
                Restore Backup
              </>
            )}
          </button>
        </form>

        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-1 shrink-0 text-green-700" size={22} />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Excel Workbook (.xlsx)</h3>
              <p className="mt-1 text-xs text-slate-500">
                One workbook containing separate worksheets for all 18 data categories.
                Intended for reporting, not database restoration.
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
              <h3 className="text-sm font-semibold text-slate-900">CSV Archive (.zip)</h3>
              <p className="mt-1 text-xs text-slate-500">
                Separate CSV files for each data category, packaged in one ZIP file.
                Intended for reporting, not database restoration.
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

        <p className="text-xs text-slate-500">
          Keep backup files in a secure location. The JSON backup does not contain
          employee passwords or pharmacy settings. Restoring business records requires
          the employee accounts referenced by those records to still exist. Downloading
          a backup does not change your database.
        </p>
      </div>
    </section>
  );
}
