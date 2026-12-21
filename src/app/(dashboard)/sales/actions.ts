
"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { z } from "zod";
import { allocateFefoStock } from "@/lib/fefo-allocation";

const saleSchema = z.object({
  items: z
    .array(
      z.object({
        medicineId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, "Add at least one medicine to the cart."),

  paymentMethod: z.enum([
    "CASH",
    "MOBILE_MONEY",
    "CARD",
    "BANK_TRANSFER",
    "OTHER",
  ]),

  discount: z.number().finite().min(0).default(0),
  amountReceived: z.number().finite().min(0),
  customerId: z.string().uuid().optional(),
});

export async function createSale(formData: FormData) {
  const cashier = await requireRole([
    "ADMIN",
    "MANAGER",
    "CASHIER",
  ]);

  let cartItems: unknown;

  try {
    cartItems = JSON.parse(String(formData.get("items") || "[]"));
  } catch {
    throw new Error("Invalid shopping cart data.");
  }

  const rawAmountReceived = formData.get("amountReceived");

  const parsed = saleSchema.safeParse({
    items: cartItems,
    paymentMethod: formData.get("paymentMethod"),
    discount: Number(formData.get("discount") || 0),
    amountReceived:
      rawAmountReceived === null
        ? Number.NaN
        : Number(rawAmountReceived),
    customerId: String(formData.get("customerId") || "").trim() || undefined,
  });

  if (!parsed.success) {
    throw new Error("Please check the sale and payment details.");
  }

  const data = parsed.data;

  // Combine repeated medicine entries.
  const quantities = new Map<string, number>();

  for (const item of data.items) {
    quantities.set(
      item.medicineId,
      (quantities.get(item.medicineId) || 0) + item.quantity
    );
  }

  const medicines = await prisma.medicine.findMany({
    where: {
      id: { in: [...quantities.keys()] },
      isActive: true,
    },
  });

  if (medicines.length !== quantities.size) {
    throw new Error("One or more selected medicines are unavailable.");
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  await prisma.$transaction(async (tx) => {
    if (data.customerId) {
      const customer = await tx.customer.findFirst({
        where: {
          id: data.customerId,
          isActive: true,
        },
        select: { id: true },
      });

      if (!customer) {
        throw new Error("Selected customer was not found or is inactive.");
      }
    }

    const allocations: {
      medicineId: string;
      batchId: string;
      quantity: number;
      unitPrice: number;
      unitCost: number;
    }[] = [];

    // Calculate money in cents to avoid floating-point errors.
    let subtotalCents = 0;

    for (const [medicineId, requestedQuantity] of quantities) {
      const batches = await tx.batch.findMany({
        where: {
          medicineId,
          quantityAvailable: { gt: 0 },
          expiryDate: { gte: today },
        },
        orderBy: [
          { expiryDate: "asc" },
          { createdAt: "asc" },
        ],
      });

      const allocationPlan = allocateFefoStock(
        batches,
        requestedQuantity
      );

      if (allocationPlan.available < requestedQuantity) {
        const medicine = medicines.find(
          (item) => item.id === medicineId
        );

        throw new Error(
          `Insufficient stock for ${medicine?.name || "a selected medicine"}. Available: ${allocationPlan.available}.`
        );
      }

      const batchesById = new Map(
        batches.map((batch) => [batch.id, batch])
      );

      for (const allocation of allocationPlan.allocations) {
        const batch = batchesById.get(allocation.batchId);

        if (!batch) {
          throw new Error("Unable to find an allocated stock batch.");
        }

        const quantityToSell = allocation.quantity;

        const updated = await tx.batch.updateMany({
          where: {
            id: batch.id,
            quantityAvailable: { gte: quantityToSell },
          },
          data: {
            quantityAvailable: {
              decrement: quantityToSell,
            },
          },
        });

        if (updated.count !== 1) {
          throw new Error(
            "Stock changed during this sale. Please try again."
          );
        }

        const unitPriceCents = Math.round(
          Number(batch.sellingPrice.toString()) * 100
        );

        const unitCostCents = Math.round(
          Number(batch.purchasePrice.toString()) * 100
        );

        allocations.push({
          medicineId,
          batchId: batch.id,
          quantity: quantityToSell,
          unitPrice: unitPriceCents / 100,
          unitCost: unitCostCents / 100,
        });

        subtotalCents += quantityToSell * unitPriceCents;
      }

      if (allocationPlan.remaining > 0) {
        throw new Error("Unable to allocate the requested stock.");
      }
    }

    const discountCents = Math.round(data.discount * 100);
    const amountReceivedCents = Math.round(
      data.amountReceived * 100
    );

    if (discountCents > subtotalCents) {
      throw new Error("Discount cannot exceed the sale subtotal.");
    }

    const totalCents = subtotalCents - discountCents;

    if (amountReceivedCents > totalCents) {
      throw new Error(
        "Amount received cannot exceed the final sale total."
      );
    }

    const paymentStatus =
      amountReceivedCents === totalCents
        ? "PAID"
        : amountReceivedCents > 0
          ? "PARTIAL"
          : "UNPAID";

    const subtotal = subtotalCents / 100;
    const discount = discountCents / 100;
    const total = totalCents / 100;
    const amountReceived = amountReceivedCents / 100;

    const tax = 0;

    const receiptNumber = `SALE-${Date.now()}-${randomUUID().slice(0, 8)}`;

    const sale = await tx.sale.create({
      data: {
        receiptNumber,
        status: "COMPLETED",
        subtotal,
        discount,
        tax,
        total,
        paymentMethod: data.paymentMethod,
        paymentStatus,
        customerId: data.customerId || null,
        cashierId: cashier.userId,
      },
    });

    // Save payment only when money has actually been received.
    if (amountReceivedCents > 0) {
      await tx.payment.create({
        data: {
          saleId: sale.id,
          amount: amountReceived,
          method: data.paymentMethod,
          receivedById: cashier.userId,
          notes: "Initial payment at point of sale",
        },
      });
    }

    // Save sale items and stock movements.
    for (const allocation of allocations) {
      await tx.saleItem.create({
        data: {
          saleId: sale.id,
          medicineId: allocation.medicineId,
          batchId: allocation.batchId,
          quantity: allocation.quantity,
          unitPrice: allocation.unitPrice,
          unitCost: allocation.unitCost,
          lineTotal:
            (allocation.quantity *
              Math.round(allocation.unitPrice * 100)) /
            100,
        },
      });

      await tx.stockMovement.create({
        data: {
          medicineId: allocation.medicineId,
          batchId: allocation.batchId,
          userId: cashier.userId,
          movementType: "SALE",
          quantityChange: -allocation.quantity,
          reason: `Sale ${receiptNumber}`,
        },
      });
    }

    // Record sale creation in the same transaction.
    await tx.auditLog.create({
      data: {
        userId: cashier.userId,
        action: "SALE_CREATED",
        entityType: "SALE",
        entityId: sale.id,
        details: {
          receiptNumber,
          subtotal,
          discount,
          tax,
          total,
          amountReceived,
          paymentStatus,
          paymentMethod: data.paymentMethod,
          customerId: data.customerId || null,
          itemCount: allocations.length,
        },
      },
    });
  }, {
    maxWait: 10_000,
    timeout: 20_000,
  });

  revalidatePath("/sales");
  revalidatePath("/inventory");
  revalidatePath("/batches");
  revalidatePath("/dashboard");

  redirect("/sales");
}


const editSaleSchema = z.object({
  saleId: z.string().min(1),
  items: saleSchema.shape.items,
  paymentMethod: saleSchema.shape.paymentMethod,
  discount: z.number().finite().min(0),
});

export async function updateSale(formData: FormData) {
  const manager = await requireRole(["ADMIN", "MANAGER"]);

  let cartItems: unknown;

  try {
    cartItems = JSON.parse(String(formData.get("items") || "[]"));
  } catch {
    throw new Error("Invalid sale items.");
  }

  const parsed = editSaleSchema.safeParse({
    saleId: String(formData.get("saleId") || ""),
    items: cartItems,
    paymentMethod: formData.get("paymentMethod"),
    discount: Number(formData.get("discount") || 0),
  });

  if (!parsed.success) {
    throw new Error("Please check the sale details.");
  }

  const data = parsed.data;

  const quantities = new Map<string, number>();

  for (const item of data.items) {
    quantities.set(
      item.medicineId,
      (quantities.get(item.medicineId) || 0) + item.quantity
    );
  }

  const medicines = await prisma.medicine.findMany({
    where: {
      id: { in: [...quantities.keys()] },
      isActive: true,
    },
  });

  if (medicines.length !== quantities.size) {
    throw new Error("One or more selected medicines are unavailable.");
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: data.saleId },
      include: {
        items: true,
        payments: true,
      },
    });

    if (!sale || sale.status !== "COMPLETED") {
      throw new Error("This sale cannot be edited.");
    }

    if (sale.payments.length > 0) {
      throw new Error(
        "This sale already has payments. Paid or partially paid sales cannot be edited."
      );
    }

    // Restore the original quantities to their original batches.
    for (const item of sale.items) {
      await tx.batch.update({
        where: { id: item.batchId },
        data: {
          quantityAvailable: {
            increment: item.quantity,
          },
        },
      });

      await tx.stockMovement.create({
        data: {
          medicineId: item.medicineId,
          batchId: item.batchId,
          userId: manager.userId,
          movementType: "ADJUSTMENT_IN",
          quantityChange: item.quantity,
          reason: `Stock restored while editing sale ${sale.receiptNumber}`,
        },
      });
    }

    await tx.saleItem.deleteMany({
      where: { saleId: sale.id },
    });

    const allocations: {
      medicineId: string;
      batchId: string;
      quantity: number;
      unitPrice: number;
      unitCost: number;
    }[] = [];

    let subtotalCents = 0;

    // Allocate the edited sale using FEFO.
    for (const [medicineId, requestedQuantity] of quantities) {
      const batches = await tx.batch.findMany({
        where: {
          medicineId,
          quantityAvailable: { gt: 0 },
          expiryDate: { gte: today },
        },
        orderBy: [
          { expiryDate: "asc" },
          { createdAt: "asc" },
        ],
      });

      const allocationPlan = allocateFefoStock(
        batches,
        requestedQuantity
      );

      if (allocationPlan.available < requestedQuantity) {
        const medicine = medicines.find(
          (item) => item.id === medicineId
        );

        throw new Error(
          `Insufficient stock for ${medicine?.name || "a selected medicine"}. Available: ${allocationPlan.available}.`
        );
      }

      const batchesById = new Map(
        batches.map((batch) => [batch.id, batch])
      );

      for (const allocation of allocationPlan.allocations) {
        const batch = batchesById.get(allocation.batchId);

        if (!batch) {
          throw new Error("Unable to find an allocated stock batch.");
        }

        const quantityToSell = allocation.quantity;

        const updated = await tx.batch.updateMany({
          where: {
            id: batch.id,
            quantityAvailable: { gte: quantityToSell },
          },
          data: {
            quantityAvailable: {
              decrement: quantityToSell,
            },
          },
        });

        if (updated.count !== 1) {
          throw new Error(
            "Stock changed during editing. Please try again."
          );
        }

        const unitPriceCents = Math.round(
          Number(batch.sellingPrice.toString()) * 100
        );

        const unitCostCents = Math.round(
          Number(batch.purchasePrice.toString()) * 100
        );

        allocations.push({
          medicineId,
          batchId: batch.id,
          quantity: quantityToSell,
          unitPrice: unitPriceCents / 100,
          unitCost: unitCostCents / 100,
        });

        subtotalCents += quantityToSell * unitPriceCents;
      }

      if (allocationPlan.remaining > 0) {
        throw new Error(
          "Unable to allocate the requested stock while editing."
        );
      }
    }

    const discountCents = Math.round(data.discount * 100);

    if (discountCents > subtotalCents) {
      throw new Error("Discount cannot exceed the sale subtotal.");
    }

    const totalCents = subtotalCents - discountCents;

    await tx.sale.update({
      where: { id: sale.id },
      data: {
        subtotal: subtotalCents / 100,
        discount: discountCents / 100,
        total: totalCents / 100,
        paymentMethod: data.paymentMethod,
        paymentStatus: "UNPAID",
      },
    });

    for (const allocation of allocations) {
      await tx.saleItem.create({
        data: {
          saleId: sale.id,
          medicineId: allocation.medicineId,
          batchId: allocation.batchId,
          quantity: allocation.quantity,
          unitPrice: allocation.unitPrice,
          unitCost: allocation.unitCost,
          lineTotal:
            (allocation.quantity *
              Math.round(allocation.unitPrice * 100)) /
            100,
        },
      });

      await tx.stockMovement.create({
        data: {
          medicineId: allocation.medicineId,
          batchId: allocation.batchId,
          userId: manager.userId,
          movementType: "SALE",
          quantityChange: -allocation.quantity,
          reason: `Edited sale ${sale.receiptNumber}`,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: manager.userId,
        action: "UPDATE",
        entityType: "SALE",
        entityId: sale.id,
        details: {
          receiptNumber: sale.receiptNumber,
          previousTotal: sale.total.toString(),
          newTotal: (totalCents / 100).toFixed(2),
        },
      },
    });
  });

  revalidatePath("/sales");
  revalidatePath("/inventory");
  revalidatePath("/batches");
  revalidatePath("/dashboard");

  redirect("/sales");
}



const refundAndVoidSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().trim().min(3).max(500),
  refundMethod: z.enum([
    "CASH",
    "MOBILE_MONEY",
    "CARD",
    "BANK_TRANSFER",
    "OTHER",
  ]).optional(),
  reference: z.string().trim().max(200).optional(),
});

export async function refundAndVoidSale(formData: FormData) {
  const manager = await requireRole(["ADMIN", "MANAGER"]);

  const parsed = refundAndVoidSchema.safeParse({
    saleId: String(formData.get("saleId") || ""),
    reason: String(formData.get("reason") || ""),
    refundMethod:
      String(formData.get("refundMethod") || "") || undefined,
    reference:
      String(formData.get("reference") || "").trim() || undefined,
  });

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message || "Invalid refund details."
    );
  }

  const data = parsed.data;

  await prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: data.saleId },
      include: {
        items: true,
        payments: true,
        refund: true,
      },
    });

    if (!sale || sale.status !== "COMPLETED") {
      throw new Error("This sale cannot be refunded or voided.");
    }

    if (sale.refund) {
      throw new Error("A refund already exists for this sale.");
    }

    const paidCents = sale.payments.reduce(
      (sum, payment) =>
        sum +
        Math.round(Number(payment.amount.toString()) * 100),
      0
    );

    const saleTotalCents = Math.round(
      Number(sale.total.toString()) * 100
    );

    if (paidCents > saleTotalCents) {
      throw new Error(
        "Recorded payments exceed the sale total. Investigate before refunding."
      );
    }

    if (paidCents > 0 && !data.refundMethod) {
      throw new Error("Select a refund payment method.");
    }

    if (paidCents > 0) {
      await tx.refund.create({
        data: {
          saleId: sale.id,
          amount: paidCents / 100,
          method: data.refundMethod!,
          reference: data.reference || null,
          reason: data.reason,
          refundedById: manager.userId,
        },
      });
    }

    // Restore stock to the original batches.
    for (const item of sale.items) {
      await tx.batch.update({
        where: { id: item.batchId },
        data: {
          quantityAvailable: {
            increment: item.quantity,
          },
        },
      });

      await tx.stockMovement.create({
        data: {
          medicineId: item.medicineId,
          batchId: item.batchId,
          userId: manager.userId,
          movementType: "RETURN",
          quantityChange: item.quantity,
          reason: `Sale ${sale.receiptNumber} voided: ${data.reason}`,
        },
      });
    }

    const updated = await tx.sale.updateMany({
      where: {
        id: sale.id,
        status: "COMPLETED",
      },
      data: {
        status: "VOIDED",
      },
    });

    if (updated.count !== 1) {
      throw new Error(
        "This sale has already been changed. Refresh and try again."
      );
    }

    await tx.auditLog.create({
      data: {
        userId: manager.userId,
        action: "REFUND_AND_VOID",
        entityType: "SALE",
        entityId: sale.id,
        details: {
          receiptNumber: sale.receiptNumber,
          saleTotal: sale.total.toString(),
          amountRefunded: (paidCents / 100).toFixed(2),
          refundMethod: data.refundMethod || null,
          refundReference: data.reference || null,
          reason: data.reason,
        },
      },
    });
  });

  revalidatePath("/sales");
  revalidatePath("/inventory");
  revalidatePath("/batches");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  redirect("/sales");
}

// Collect additional payments against existing sales.
const collectPaymentSchema = z.object({
  saleId: z.string().min(1),
  amount: z.number().finite().positive(),
  method: z.enum([
    "CASH",
    "MOBILE_MONEY",
    "CARD",
    "BANK_TRANSFER",
    "OTHER",
  ]),
  reference: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function collectPayment(formData: FormData) {
  const collector = await requireRole([
    "ADMIN",
    "MANAGER",
    "CASHIER",
  ]);

  const parsed = collectPaymentSchema.safeParse({
    saleId: String(formData.get("saleId") || ""),
    amount: Number(formData.get("amount")),
    method: String(formData.get("method") || ""),
    reference:
      String(formData.get("reference") || "").trim() || undefined,
    notes:
      String(formData.get("notes") || "").trim() || undefined,
  });

  if (!parsed.success) {
    throw new Error(
      parsed.error.issues[0]?.message || "Invalid payment details."
    );
  }

  const data = parsed.data;
  const amountCents = Math.round(data.amount * 100);

  if (amountCents <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  await prisma.$transaction(
    async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id: data.saleId },
        include: {
          payments: true,
          refund: true,
        },
      });

      if (!sale || sale.status !== "COMPLETED") {
        throw new Error("This sale cannot receive payments.");
      }

      if (sale.refund) {
        throw new Error("A refunded sale cannot receive payments.");
      }

      const totalCents = Math.round(
        Number(sale.total.toString()) * 100
      );

      const paidCents = sale.payments.reduce(
        (sum, payment) =>
          sum +
          Math.round(Number(payment.amount.toString()) * 100),
        0
      );

      const balanceCents = totalCents - paidCents;

      if (balanceCents <= 0) {
        throw new Error("This sale has already been fully paid.");
      }

      if (amountCents > balanceCents) {
        throw new Error(
          `Payment exceeds the outstanding balance of ${(balanceCents / 100).toFixed(2)}.`
        );
      }

      const newPaidCents = paidCents + amountCents;

      const newPaymentStatus =
        newPaidCents === totalCents ? "PAID" : "PARTIAL";

      await tx.payment.create({
        data: {
          saleId: sale.id,
          amount: amountCents / 100,
          method: data.method,
          reference: data.reference || null,
          notes: data.notes || "Subsequent payment collection",
          receivedById: collector.userId,
        },
      });

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          paymentStatus: newPaymentStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: collector.userId,
          action: "PAYMENT_RECEIVED",
          entityType: "SALE",
          entityId: sale.id,
          details: {
            receiptNumber: sale.receiptNumber,
            amountReceived: (amountCents / 100).toFixed(2),
            previousBalance: (balanceCents / 100).toFixed(2),
            remainingBalance: (
              (balanceCents - amountCents) / 100
            ).toFixed(2),
            paymentMethod: data.method,
            reference: data.reference || null,
          },
        },
      });
    },
    {
      isolationLevel: "Serializable",
    }
  );

  revalidatePath("/sales");
  revalidatePath("/dashboard");
  revalidatePath("/reports");

  redirect("/sales");
}
