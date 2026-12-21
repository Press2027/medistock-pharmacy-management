import { connection } from "next/server";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import StockMovementsTable from "./stock-movements-table";

export const instant = false;

export default async function StockMovementsPage() {
  await connection();
  await requireRole(["ADMIN", "MANAGER", "VIEWER"]);

  const movements = await prisma.stockMovement.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      medicine: {
        select: {
          name: true,
          sku: true,
          unit: true,
        },
      },
      batch: {
        select: {
          batchNumber: true,
        },
      },
      user: {
        select: {
          name: true,
          email: true,
        },
      },
    },
  });

  const records = movements.map((movement) => ({
    id: movement.id,
    medicine: movement.medicine.name,
    sku: movement.medicine.sku,
    unit: movement.medicine.unit,
    batchNumber: movement.batch?.batchNumber ?? "-",
    user: movement.user.name,
    email: movement.user.email,
    movementType: movement.movementType,
    quantityChange: movement.quantityChange,
    reason: movement.reason ?? "",
    createdAt: movement.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Stock Movement History
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Track stock received, sold, returned, and adjusted across MediStock.
        </p>
      </div>

      <StockMovementsTable movements={records} />
    </div>
  );
}