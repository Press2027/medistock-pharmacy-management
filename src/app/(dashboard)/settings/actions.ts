"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const settingsSchema = z.object({
  pharmacyName: z.string().trim().min(2, "Pharmacy name is required."),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.string().trim().email(), z.literal("")]),
  address: z.string().trim().max(300).optional(),
  currency: z.enum(["SSP", "USD", "KES", "UGX", "EUR", "GBP"]),
  theme: z.enum(["SLATE", "BLUE", "TEAL", "WARM"]),
});

export async function savePharmacySettings(formData: FormData) {
  await requireRole(["ADMIN"]);

  const parsed = settingsSchema.safeParse({
    pharmacyName: formData.get("pharmacyName"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    address: formData.get("address"),
    currency: formData.get("currency"),
    theme: formData.get("theme"),
  });

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message || "Please check your settings."
    );
  }

  const data = parsed.data;

  await prisma.pharmacySettings.upsert({
    where: { id: "default" },
    update: {
      pharmacyName: data.pharmacyName,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
      currency: data.currency,
      theme: data.theme,
    },
    create: {
      id: "default",
      pharmacyName: data.pharmacyName,
      phone: data.phone || null,
      email: data.email || null,
      address: data.address || null,
      currency: data.currency,
      theme: data.theme,
    },
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/sales");

  redirect("/settings?saved=1");
}

export async function resetPharmacySettings() {
  const user = await requireRole(["ADMIN"]);

  await prisma.$transaction(async (tx) => {
    await tx.pharmacySettings.upsert({
      where: { id: "default" },
      update: {
        pharmacyName: "MediStock Pharmacy",
        phone: null,
        email: null,
        address: null,
        currency: "SSP",
        theme: "SLATE",
      },
      create: {
        id: "default",
        pharmacyName: "MediStock Pharmacy",
        phone: null,
        email: null,
        address: null,
        currency: "SSP",
        theme: "SLATE",
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "SETTINGS_RESET",
        entityType: "PHARMACY_SETTINGS",
        entityId: "default",
        details: {
          resetFields: [
            "pharmacyName",
            "phone",
            "email",
            "address",
            "currency",
            "theme",
          ],
        },
      },
    });
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/sales");

  redirect("/settings?reset=1");
}