"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const purchaseItemSchema = z.object({
  medicineId: z.string().min(1, "Select a medicine"),
  batchNumber: z.string().trim().min(1, "Batch number is required"),
  expiryDate: z.string().min(1, "Expiry date is required"),
  quantity: z.coerce.number().int().positive(),
  unitCost: z.coerce.number().positive(),
});

const purchaseSchema = z.object({
  supplierId: z.string().min(1, "Select a supplier"),
  items: z.array(purchaseItemSchema).min(1).max(50),
});

export async function createPurchase(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const submittedMedicineIds = formData.getAll("medicineId");
  const batchNumbers = formData.getAll("batchNumber");
  const expiryDates = formData.getAll("expiryDate");
  const quantities = formData.getAll("quantity");
  const unitCosts = formData.getAll("unitCost");

  const itemCount = submittedMedicineIds.length;

  if (
    itemCount < 1 ||
    itemCount > 50 ||
    batchNumbers.length !== itemCount ||
    expiryDates.length !== itemCount ||
    quantities.length !== itemCount ||
    unitCosts.length !== itemCount
  ) {
    throw new Error("Invalid number of purchase items.");
  }

  const rawItems = submittedMedicineIds.map((medicineId, index) => ({
    medicineId: typeof medicineId === "string" ? medicineId : "",
    batchNumber: batchNumbers[index],
    expiryDate: expiryDates[index],
    quantity: quantities[index],
    unitCost: unitCosts[index],
  }));

  const parsed = purchaseSchema.safeParse({
    supplierId: formData.get("supplierId"),
    items: rawItems,
  });

  if (!parsed.success) {
    throw new Error("Please check all purchase details.");
  }

  const data = parsed.data;
  const today = new Date().toISOString().slice(0, 10);

  const preparedItems = data.items.map((item) => {
    const expiryDate = new Date(`${item.expiryDate}T00:00:00.000Z`);

    if (
      Number.isNaN(expiryDate.getTime()) ||
      item.expiryDate <= today
    ) {
      throw new Error("All medicine expiry dates must be in the future.");
    }

    return {
      ...item,
      expiryDate,
      lineTotal: Math.round(item.quantity * item.unitCost * 100) / 100,
    };
  });

  const batchKeys = preparedItems.map(
    (item) => `${item.medicineId}:${item.batchNumber}`
  );

  if (new Set(batchKeys).size !== batchKeys.length) {
    throw new Error("Duplicate medicine and batch number.");
  }

  const supplier = await prisma.supplier.findFirst({
    where: { id: data.supplierId, isActive: true },
  });

  if (!supplier) {
    throw new Error("Supplier not found or inactive.");
  }

  const medicineIds = [
    ...new Set(preparedItems.map((item) => item.medicineId)),
  ];

  const activeMedicines = await prisma.medicine.findMany({
    where: {
      id: { in: medicineIds },
      isActive: true,
    },
    select: { id: true },
  });

  if (activeMedicines.length !== medicineIds.length) {
    throw new Error("One or more medicines are not active.");
  }

  const existingBatches = await prisma.batch.findMany({
    where: {
      OR: preparedItems.map((item) => ({
        medicineId: item.medicineId,
        batchNumber: item.batchNumber,
      })),
    },
    select: {
      medicineId: true,
      batchNumber: true,
    },
  });

  if (existingBatches.length > 0) {
    throw new Error("One or more batch numbers already exist.");
  }

  const totalAmount = Math.round(
    preparedItems.reduce((sum, item) => sum + item.lineTotal, 0) * 100
  ) / 100;

  await prisma.purchase.create({
    data: {
      referenceNumber: `PO-${Date.now()}`,
      status: "ORDERED",
      totalAmount,
      supplierId: supplier.id,
      createdById: user.userId,
      items: {
        create: preparedItems.map((item) => ({
          medicineId: item.medicineId,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          quantity: item.quantity,
          unitCost: item.unitCost,
          lineTotal: item.lineTotal,
        })),
      },
    },
  });

  revalidatePath("/purchases");
  redirect("/purchases");
}

export async function receivePurchase(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const purchaseId = formData.get("purchaseId");

  if (typeof purchaseId !== "string" || !purchaseId) {
    throw new Error("Invalid purchase order.");
  }

  const purchase = await prisma.purchase.findUnique({
    where: { id: purchaseId },
    include: { items: true },
  });

  if (!purchase || purchase.status !== "ORDERED") {
    throw new Error("This purchase cannot be received.");
  }

  if (purchase.items.length === 0) {
    throw new Error("This purchase has no items.");
  }

  const sellingPrices = new Map<string, number>();

  for (const item of purchase.items) {
    const value = formData.get(`sellingPrice_${item.id}`);

    const parsedPrice = z.coerce.number().positive().safeParse(value);

    if (!parsedPrice.success) {
      throw new Error(
        `Enter a valid selling price for purchase item ${item.batchNumber}.`
      );
    }

    sellingPrices.set(item.id, parsedPrice.data);
  }

  await prisma.$transaction(async (tx) => {
    for (const item of purchase.items) {
      const sellingPrice = sellingPrices.get(item.id);

      if (sellingPrice === undefined) {
        throw new Error("Missing selling price for a purchase item.");
      }

      await tx.batch.create({
        data: {
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          purchasePrice: item.unitCost,
          sellingPrice,
          quantityReceived: item.quantity,
          quantityAvailable: item.quantity,
          medicineId: item.medicineId,
          supplierId: purchase.supplierId,
          purchaseItemId: item.id,
          movements: {
            create: {
              movementType: "PURCHASE",
              quantityChange: item.quantity,
              reason: `Received from purchase ${purchase.referenceNumber}`,
              medicineId: item.medicineId,
              userId: user.userId,
            },
          },
        },
      });
    }

    await tx.purchase.update({
      where: { id: purchase.id },
      data: { status: "RECEIVED" },
    });
  });

  revalidatePath("/purchases");
  revalidatePath("/batches");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");

  redirect("/purchases");
}