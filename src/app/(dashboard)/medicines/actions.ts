
"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required"),
  description: z.string().trim().optional(),
});

const medicineSchema = z.object({
  name: z.string().trim().min(2, "Medicine name is required"),
  genericName: z.string().trim().optional(),
  sku: z.string().trim().min(2, "SKU is required"),
  barcode: z.string().trim().optional(),
  manufacturer: z.string().trim().optional(),
  unit: z.string().trim().min(1, "Unit is required"),
  minimumStock: z.coerce.number().int().min(0),
  categoryId: z.string().min(1, "Select a category"),
  requiresPrescription: z.boolean(),
});

export async function createCategory(formData: FormData) {
  await requireRole([
    "ADMIN",
    "MANAGER",
    "MANAGER",
  ]);

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
  });

  if (!parsed.success) {
    throw new Error("Please provide a valid category name.");
  }

  await prisma.category.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description || null,
    },
  });

  revalidatePath("/medicines");
}

export async function createMedicine(formData: FormData) {
  await requireRole([
    "ADMIN",
    "MANAGER",
    "MANAGER",
  ]);

  const parsed = medicineSchema.safeParse({
    name: formData.get("name"),
    genericName: formData.get("genericName") || undefined,
    sku: formData.get("sku"),
    barcode: formData.get("barcode") || undefined,
    manufacturer: formData.get("manufacturer") || undefined,
    unit: formData.get("unit"),
    minimumStock: formData.get("minimumStock") || 10,
    categoryId: formData.get("categoryId"),
    requiresPrescription: formData.get("requiresPrescription") === "on",
  });

  if (!parsed.success) {
    throw new Error("Please check the medicine details and try again.");
  }

  const data = parsed.data;

  await prisma.medicine.create({
    data: {
      name: data.name,
      genericName: data.genericName || null,
      sku: data.sku,
      barcode: data.barcode || null,
      manufacturer: data.manufacturer || null,
      unit: data.unit,
      minimumStock: data.minimumStock,
      categoryId: data.categoryId,
      requiresPrescription: data.requiresPrescription,
    },
  });

  revalidatePath("/medicines");
  redirect("/medicines");
}
