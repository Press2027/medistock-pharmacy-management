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

export async function formatBusinessData(formData: FormData) {
  const user = await requireRole(["ADMIN"]);

  if (formData.get("confirmation") !== "FORMAT") {
    throw new Error("Please type FORMAT exactly to confirm.");
  }

  if (formData.get("backupAcknowledged") !== "yes") {
    throw new Error(
      "Please confirm that you have downloaded and safely stored a current backup.",
    );
  }

  await prisma.$transaction(
    async (tx) => {
      const deletedRecords: Record<string, number> = {};

      const deleteRecords = async (
        name: string,
        operation: () => Promise<{ count: number }>,
      ) => {
        const result = await operation();
        deletedRecords[name] = result.count;
      };

      // Remove dependent business records before their parent records.
      // Employee accounts and pharmacy settings are deliberately preserved.
      await deleteRecords("offlineSyncRequests", () =>
        tx.offlineSyncRequest.deleteMany(),
      );

            await deleteRecords("passwordResetTokens", () =>
        tx.passwordResetToken.deleteMany(),
      );
await deleteRecords("supplierPayments", () =>
        tx.supplierPayment.deleteMany(),
      );

      await deleteRecords("refunds", () => tx.refund.deleteMany());

      await deleteRecords("payments", () => tx.payment.deleteMany());

      await deleteRecords("saleItems", () => tx.saleItem.deleteMany());

      await deleteRecords("stockMovements", () =>
        tx.stockMovement.deleteMany(),
      );

      await deleteRecords("expenses", () => tx.expense.deleteMany());

      await deleteRecords("sales", () => tx.sale.deleteMany());

      await deleteRecords("batches", () => tx.batch.deleteMany());

      await deleteRecords("purchaseItems", () =>
        tx.purchaseItem.deleteMany(),
      );

      await deleteRecords("purchases", () => tx.purchase.deleteMany());

      await deleteRecords("medicines", () => tx.medicine.deleteMany());

      await deleteRecords("customers", () => tx.customer.deleteMany());

      await deleteRecords("suppliers", () => tx.supplier.deleteMany());

      await deleteRecords("categories", () => tx.category.deleteMany());

      // Clear previous audit history, then record this operation.
      await deleteRecords("auditLogs", () => tx.auditLog.deleteMany());

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "DATA_FORMATTED",
          entityType: "SYSTEM",
          details: {
            description:
              "All pharmacy business data was permanently cleared.",
            formattedAt: new Date().toISOString(),
            deletedRecords,
            preserved: [
              "Employee accounts and passwords",
              "Employee roles and account statuses",
              "Pharmacy settings",
            ],
          },
        },
      });
    },
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/medicines");
  revalidatePath("/sales");
  revalidatePath("/purchases");
  revalidatePath("/customers");
  revalidatePath("/suppliers");
  revalidatePath("/expenses");
  revalidatePath("/reports");
  revalidatePath("/audit-logs");
  revalidatePath("/stock-movements");
  revalidatePath("/batches");

  redirect("/settings?formatted=1");
}