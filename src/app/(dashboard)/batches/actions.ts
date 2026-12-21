
"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const batchSchema = z.object({
  medicineId: z.string().min(1, "Select a medicine"),
  supplierId: z.string().min(1, "Select a supplier"),
  batchNumber: z.string().trim().min(1, "Batch number is required"),
  expiryDate: z.string().min(1, "Expiry date is required"),
  quantityReceived: z.coerce.number().int().positive(),
  purchasePrice: z.coerce.number().positive(),
  sellingPrice: z.coerce.number().positive(),
});

export async function receiveStock(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsed = batchSchema.safeParse({
    medicineId: formData.get("medicineId"),
    supplierId: formData.get("supplierId"),
    batchNumber: formData.get("batchNumber"),
    expiryDate: formData.get("expiryDate"),
    quantityReceived: formData.get("quantityReceived"),
    purchasePrice: formData.get("purchasePrice"),
    sellingPrice: formData.get("sellingPrice"),
  });

  if (!parsed.success) {
    throw new Error("Please check all stock receipt details.");
  }

  const data = parsed.data;

  const expiryDate = new Date(`${data.expiryDate}T00:00:00.000Z`);

  if (
    Number.isNaN(expiryDate.getTime()) ||
    expiryDate <=
      new Date(
        new Date().toISOString().slice(0, 10) + "T00:00:00.000Z"
      )
  ) {
    throw new Error("The batch expiry date must be in the future.");
  }

  if (data.sellingPrice < data.purchasePrice) {
    throw new Error("Selling price should not be lower than purchase price.");
  }

  const [medicine, supplier] = await Promise.all([
    prisma.medicine.findFirst({
      where: { id: data.medicineId, isActive: true },
    }),
    prisma.supplier.findFirst({
      where: { id: data.supplierId, isActive: true },
    }),
  ]);

  if (!medicine) {
    throw new Error("Selected medicine was not found or is inactive.");
  }

  if (!supplier) {
    throw new Error("Selected supplier was not found or is inactive.");
  }

  const existingBatch = await prisma.batch.findUnique({
    where: {
      medicineId_batchNumber: {
        medicineId: data.medicineId,
        batchNumber: data.batchNumber,
      },
    },
  });

  if (existingBatch) {
    throw new Error("This batch number already exists for this medicine.");
  }

  try {
    await prisma.batch.create({
      data: {
        batchNumber: data.batchNumber,
        expiryDate,
        purchasePrice: data.purchasePrice,
        sellingPrice: data.sellingPrice,
        quantityReceived: data.quantityReceived,
        quantityAvailable: data.quantityReceived,
        medicine: {
          connect: { id: medicine.id },
        },
        supplier: {
          connect: { id: supplier.id },
        },
        movements: {
          create: {
            movementType: "PURCHASE",
            quantityChange: data.quantityReceived,
            reason: "Initial stock received",
            medicine: {
              connect: { id: medicine.id },
            },
            user: {
              connect: { id: user.userId },
            },
          },
        },
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new Error("This batch number already exists for this medicine.");
    }

    throw error;
  }

  revalidatePath("/batches");
  revalidatePath("/inventory");
  revalidatePath("/dashboard");

  redirect("/batches");
}
