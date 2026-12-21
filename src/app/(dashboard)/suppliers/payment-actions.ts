"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const paymentMethods = [
  "CASH",
  "MOBILE_MONEY",
  "CARD",
  "BANK_TRANSFER",
  "OTHER",
] as const;

const supplierPaymentSchema = z.object({
  purchaseId: z.string().uuid(),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter a valid amount with up to two decimal places.")
    .transform(Number)
    .refine((value) => Number.isFinite(value) && value > 0, {
      message: "Payment amount must be greater than zero.",
    })
    .refine((value) => value <= 9999999999.99, {
      message: "Payment amount is too large.",
    }),
  method: z.enum(paymentMethods),
  reference: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

function toCents(amount: number | { toString(): string }): number {
  return Math.round(Number(amount) * 100);
}

export async function recordSupplierPayment(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsed = supplierPaymentSchema.safeParse({
    purchaseId: formData.get("purchaseId"),
    amount: formData.get("amount"),
    method: formData.get("method"),
    reference: formData.get("reference") || undefined,
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    throw new Error("Please check all supplier payment details.");
  }

  const data = parsed.data;
  const paymentCents = toCents(data.amount);

  await prisma.$transaction(
    async (tx) => {
      const purchase = await tx.purchase.findUnique({
        where: { id: data.purchaseId },
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
          supplierPayments: {
            select: {
              amount: true,
            },
          },
        },
      });

      if (!purchase) {
        throw new Error("Purchase record not found.");
      }

      if (purchase.status !== "RECEIVED") {
        throw new Error("Payments can only be recorded for received purchases.");
      }

      const totalCents = toCents(purchase.totalAmount);
      const paidCents = purchase.supplierPayments.reduce(
        (sum, payment) => sum + toCents(payment.amount),
        0
      );
      const outstandingCents = totalCents - paidCents;

      if (outstandingCents <= 0) {
        throw new Error("This purchase has already been fully paid.");
      }

      if (paymentCents > outstandingCents) {
        throw new Error(
          `Payment exceeds the outstanding balance of ${(outstandingCents / 100).toFixed(2)}.`
        );
      }

      const payment = await tx.supplierPayment.create({
        data: {
          purchaseId: purchase.id,
          amount: paymentCents / 100,
          method: data.method,
          reference: data.reference || null,
          notes: data.notes || null,
          paidById: user.userId,
        },
      });

      const remainingCents = outstandingCents - paymentCents;

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "SUPPLIER_PAYMENT_RECORDED",
          entityType: "SUPPLIER_PAYMENT",
          entityId: payment.id,
          details: {
            supplierId: purchase.supplier.id,
            supplierName: purchase.supplier.name,
            purchaseId: purchase.id,
            purchaseReference: purchase.referenceNumber,
            amount: (paymentCents / 100).toFixed(2),
            method: payment.method,
            reference: payment.reference,
            remainingBalance: (remainingCents / 100).toFixed(2),
          },
        },
      });
    },
    {
      isolationLevel: "Serializable",
      maxWait: 10000,
      timeout: 20000,
    }
  );

  revalidatePath("/suppliers");
  revalidatePath("/purchases");
  revalidatePath("/reports");
  revalidatePath("/dashboard");

  redirect("/purchases");
}