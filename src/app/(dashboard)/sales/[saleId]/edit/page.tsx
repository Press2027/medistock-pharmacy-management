
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SalesCart from "../../sales-cart";

export const instant = false;

export default async function EditSalePage({
  params,
}: {
  params: Promise<{ saleId: string }>;
}) {
  await connection();
  await requireRole(["ADMIN", "MANAGER"]);

  const { saleId } = await params;

  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: {
      items: true,
      payments: true,
    },
  });

  if (!sale) {
    notFound();
  }

  if (sale.status !== "COMPLETED" || sale.payments.length > 0) {
    return (
      <div className="space-y-5">
        <Link
          href="/sales"
          className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-900"
        >
          <ArrowLeft size={16} />
          Back to Sales
        </Link>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
          <h1 className="text-xl font-bold text-amber-900">
            Sale cannot be edited
          </h1>
          <p className="mt-2 text-sm text-amber-800">
            Only completed sales without recorded payments can be edited.
            Paid or partially paid sales must retain their financial history.
          </p>
        </div>
      </div>
    );
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const originalBatchIds = sale.items.map((item) => item.batchId);

  const medicines = await prisma.medicine.findMany({
    where: {
      isActive: true,
    },
    include: {
      batches: {
        where: {
          expiryDate: { gte: today },
          OR: [
            { quantityAvailable: { gt: 0 } },
            { id: { in: originalBatchIds } },
          ],
        },
        orderBy: [
          { expiryDate: "asc" },
          { createdAt: "asc" },
        ],
      },
    },
    orderBy: { name: "asc" },
  });

  const originalQuantityByBatch = new Map<string, number>();

  for (const item of sale.items) {
    originalQuantityByBatch.set(
      item.batchId,
      (originalQuantityByBatch.get(item.batchId) || 0) + item.quantity
    );
  }

  const medicineOptions = medicines
    .map((medicine) => {
      const batches = medicine.batches.map((batch) => ({
        quantityAvailable:
          batch.quantityAvailable +
          (originalQuantityByBatch.get(batch.id) || 0),
        sellingPrice: Number(batch.sellingPrice.toString()),
      }));

      return {
        id: medicine.id,
        name: medicine.name,
        sku: medicine.sku,
        available: batches.reduce(
          (sum, batch) => sum + batch.quantityAvailable,
          0
        ),
        batches,
      };
    })
    .filter((medicine) => medicine.available > 0);

  const initialItemsMap = new Map<string, number>();

  for (const item of sale.items) {
    initialItemsMap.set(
      item.medicineId,
      (initialItemsMap.get(item.medicineId) || 0) + item.quantity
    );
  }

  const initialItems = [...initialItemsMap.entries()].map(
    ([medicineId, quantity]) => ({
      medicineId,
      quantity,
    })
  );

  const missingMedicine = initialItems.some(
    (item) =>
      !medicineOptions.some((medicine) => medicine.id === item.medicineId)
  );

  if (missingMedicine) {
    return (
      <div className="space-y-5">
        <Link
          href="/sales"
          className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-900"
        >
          <ArrowLeft size={16} />
          Back to Sales
        </Link>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
          <h1 className="text-xl font-bold text-amber-900">
            Sale cannot be edited
          </h1>
          <p className="mt-2 text-sm text-amber-800">
            One or more medicines in this sale are inactive or unavailable.
            Review the medicine records before editing this sale.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/sales"
          className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-900"
        >
          <ArrowLeft size={16} />
          Back to Sales
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-slate-800">
          Edit Sale
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Receipt: {sale.receiptNumber}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <p className="mb-5 text-sm text-slate-500">
          Update the medicines, quantities, discount, or payment method.
          The system will recalculate the total and update stock.
        </p>

        <SalesCart
          medicines={medicineOptions}
          saleId={sale.id}
          initialItems={initialItems}
          initialPaymentMethod={sale.paymentMethod}
          initialDiscount={Number(sale.discount.toString())}
        />
      </div>
    </div>
  );
}
