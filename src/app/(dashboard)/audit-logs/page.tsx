import { connection } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AuditLogsTable from "./audit-logs-table";

export const instant = false;

export default async function AuditLogsPage() {
  await connection();

  await requireRole(["ADMIN", "MANAGER"]);

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  const records = logs.map((log) => ({
    id: log.id,
    user: log.user.name,
    email: log.user.email,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    details: log.details ? JSON.stringify(log.details, null, 2) : "",
    createdAt: log.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Audit Logs
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Track employee activities and changes made throughout MediStock.
        </p>
      </div>

      <AuditLogsTable logs={records} />
    </div>
  );
}
