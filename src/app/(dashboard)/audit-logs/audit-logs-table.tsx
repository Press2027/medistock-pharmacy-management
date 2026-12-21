"use client";

import { useMemo, useState } from "react";

type AuditRecord = {
  id: string;
  user: string;
  email: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string;
  createdAt: string;
};

type Props = {
  logs: AuditRecord[];
};
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Africa/Juba",
  }).format(new Date(value));
}
export default function AuditLogsTable({ logs }: Props) {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditRecord | null>(null);

  const filteredLogs = useMemo(() => {
    const term = search.toLowerCase().trim();

    return logs.filter((log) => {
      const matchesSearch =
        !term ||
        log.user.toLowerCase().includes(term) ||
        log.email.toLowerCase().includes(term) ||
        log.action.toLowerCase().includes(term) ||
        log.entityType.toLowerCase().includes(term) ||
        (log.entityId ?? "").toLowerCase().includes(term) ||
        log.details.toLowerCase().includes(term);

      const matchesAction =
        actionFilter === "ALL" || log.action === actionFilter;

      const matchesEntity =
        entityFilter === "ALL" || log.entityType === entityFilter;

      const logDate = log.createdAt.slice(0, 10);
      const matchesFrom = !dateFrom || logDate >= dateFrom;
      const matchesTo = !dateTo || logDate <= dateTo;

      return (
        matchesSearch &&
        matchesAction &&
        matchesEntity &&
        matchesFrom &&
        matchesTo
      );
    });
  }, [logs, search, actionFilter, entityFilter, dateFrom, dateTo]);

  const actions = Array.from(new Set(logs.map((log) => log.action))).sort();
  const entities = Array.from(
    new Set(logs.map((log) => log.entityType))
  ).sort();

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Total Activities</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {logs.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Filtered Activities</p>
          <p className="mt-2 text-2xl font-bold text-teal-700">
            {filteredLogs.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Activity Types</p>
          <p className="mt-2 text-2xl font-bold text-slate-800">
            {actions.length}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-slate-800">
          Filter Audit Logs
        </h2>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search user, action, record..."
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
          />

          <select
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ALL">All Actions</option>
            {actions.map((action) => (
              <option key={action} value={action}>
                {action.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <select
            value={entityFilter}
            onChange={(event) => setEntityFilter(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="ALL">All Record Types</option>
            {entities.map((entity) => (
              <option key={entity} value={entity}>
                {entity}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            aria-label="From date"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            aria-label="To date"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setActionFilter("ALL");
            setEntityFilter("ALL");
            setDateFrom("");
            setDateTo("");
          }}
          className="mt-3 text-sm font-medium text-teal-700 hover:underline"
        >
          Clear filters
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-semibold text-slate-800">
            Activity History
          </h2>
          <span className="text-xs text-slate-500">
            Latest 500 records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Date & Time</th>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Record Type</th>
                <th className="px-5 py-3">Record ID</th>
                <th className="px-5 py-3">Details</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {formatDate(log.createdAt)}
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-medium text-slate-800">
                      {log.user}
                    </p>
                    <p className="text-xs text-slate-500">{log.email}</p>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        log.action === "DELETE" ||
                        log.action.includes("REFUND")
                          ? "bg-red-50 text-red-700"
                          : log.action === "CREATE"
                            ? "bg-green-50 text-green-700"
                            : log.action === "UPDATE"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {log.action.replaceAll("_", " ")}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    {log.entityType}
                  </td>

                  <td className="max-w-36 truncate px-5 py-4 font-mono text-xs text-slate-500">
                    {log.entityId ?? "—"}
                  </td>

                  <td className="px-5 py-4">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="font-medium text-teal-700 hover:underline"
                    >
                      View details
                    </button>
                  </td>
                </tr>
              ))}

              {filteredLogs.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-slate-500"
                  >
                    No audit records match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h2 className="font-semibold text-slate-800">
                  Audit Record Details
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedLog.action} · {selectedLog.entityType}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Employee</p>
                  <p className="font-medium text-slate-800">
                    {selectedLog.user}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedLog.email}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Date & Time</p>
                  <p className="font-medium text-slate-800">
                    {formatDate(selectedLog.createdAt)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Record ID</p>
                  <p className="break-all font-mono text-xs text-slate-700">
                    {selectedLog.entityId ?? "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Audit ID</p>
                  <p className="break-all font-mono text-xs text-slate-700">
                    {selectedLog.id}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-slate-700">
                  Recorded Details
                </p>
                <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-4 text-xs text-slate-100">
                  {selectedLog.details || "No additional details recorded."}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
