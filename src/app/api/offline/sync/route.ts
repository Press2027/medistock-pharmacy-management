import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { allocateFefoStock } from "@/lib/fefo-allocation";



const paymentMethodSchema = z.enum([
  "CASH",
  "MOBILE_MONEY",
  "CARD",
  "BANK_TRANSFER",
  "OTHER",
]);

const salePayloadSchema = z.object({
  items: z.array(
    z.object({
      medicineId: z.string().uuid(),
      quantity: z.number().int().positive(),
    })
  ).min(1),
  paymentMethod: paymentMethodSchema,
  discount: z.number().finite().min(0),
  amountReceived: z.number().finite().min(0),
  customerId: z.string().uuid().optional(),
});

const paymentPayloadSchema = z.object({
  saleId: z.string().uuid(),
  amount: z.number().finite().positive(),
  method: paymentMethodSchema,
  reference: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(500).optional(),
});

const stockReceiptPayloadSchema = z.object({
  medicineId: z.string().uuid(),
  supplierId: z.string().uuid(),
  batchNumber: z.string().trim().min(1).max(100),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quantityReceived: z.number().int().positive(),
  purchasePrice: z.number().finite().positive().max(9999999999.99),
  sellingPrice: z.number().finite().positive().max(9999999999.99),
});

const envelopeSchema = z.object({
  id: z.string().uuid(),
  createdByUserId: z.string().uuid(),
  type: z.enum(["SALE", "PAYMENT", "STOCK_RECEIPT"]),
  payload: z.unknown(),
});

class SyncConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SyncConflictError";
  }
}

function getErrorCode(error: unknown): string | undefined {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }

  return undefined;
}

async function existingRequestResponse(
  clientRequestId: string,
  userId: string,
  type: string,
  payloadHash: string
) {
  const existing = await prisma.offlineSyncRequest.findUnique({
    where: { clientRequestId },
  });

  if (!existing) return null;

  if (
    existing.userId !== userId ||
    existing.transactionType !== type ||
    existing.payloadHash !== payloadHash
  ) {
    return NextResponse.json(
      {
        id: clientRequestId,
        status: "CONFLICT",
        code: "IDEMPOTENCY_KEY_REUSED",
        message: "This request ID has already been used for different transaction data.",
      },
      { status: 409 }
    );
  }

  if (existing.status === "SYNCED") {
    return NextResponse.json({
      id: clientRequestId,
      status: "SYNCED",
      duplicate: true,
      result: existing.result,
    });
  }

  if (existing.status === "CONFLICT") {
    return NextResponse.json(
      {
        id: clientRequestId,
        status: "CONFLICT",
        message: existing.lastError || "This transaction needs review.",
      },
      { status: 409 }
    );
  }

  return NextResponse.json(
    {
      id: clientRequestId,
      status: "PROCESSING",
      message: "This transaction is already being processed.",
    },
    { status: 202 }
  );
}

export async function POST(request: Request) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    return NextResponse.json(
      { message: "Your employee account is inactive or unavailable." },
      { status: 401 }
    );
  }

  if (!["ADMIN", "MANAGER", "CASHIER"].includes(user.role)) {
    return NextResponse.json(
      { message: "You do not have permission to synchronize transactions." },
      { status: 403 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON request." },
      { status: 400 }
    );
  }

  const envelope = envelopeSchema.safeParse(body);

  if (!envelope.success) {
    return NextResponse.json(
      { message: "Invalid synchronization request.", issues: envelope.error.issues },
      { status: 400 }
    );
  }

  const { id, type, createdByUserId } = envelope.data;

  if (createdByUserId !== user.id) {
    return NextResponse.json(
      {
        id,
        status: "FAILED",
        code: "EMPLOYEE_MISMATCH",
        message:
          "This queued transaction belongs to a different employee. Sign in with the employee account that created it.",
      },
      { status: 403 }
    );
  }

  if (
    type === "STOCK_RECEIPT" &&
    user.role !== "ADMIN" &&
    user.role !== "MANAGER"
  ) {
    return NextResponse.json(
      { id, message: "Only administrators and managers can synchronize stock receipts." },
      { status: 403 }
    );
  }

  let payload:
    | z.infer<typeof salePayloadSchema>
    | z.infer<typeof paymentPayloadSchema>
    | z.infer<typeof stockReceiptPayloadSchema>;

  if (type === "SALE") {
    const parsed = salePayloadSchema.safeParse(envelope.data.payload);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid offline sale.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    payload = parsed.data;
  } else if (type === "PAYMENT") {
    const parsed = paymentPayloadSchema.safeParse(envelope.data.payload);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid offline payment.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    payload = parsed.data;
  } else {
    const parsed = stockReceiptPayloadSchema.safeParse(envelope.data.payload);

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Invalid offline stock receipt.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    payload = parsed.data;
  }

  const payloadHash = createHash("sha256")
    .update(JSON.stringify({ type, payload }))
    .digest("hex");

  const previousResponse = await existingRequestResponse(
    id,
    user.id,
    type,
    payloadHash
  );

  if (previousResponse) return previousResponse;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        // Claim the request ID in the same transaction as the sale/payment.
        // If processing fails, this claim rolls back too.
        await tx.offlineSyncRequest.create({
          data: {
            clientRequestId: id,
            userId: user.id,
            transactionType: type,
            payloadHash,
            status: "PROCESSING",
          },
        });

        let serverResult: Record<string, string | number | null>;

        if (type === "SALE") {
          const data = payload as z.infer<typeof salePayloadSchema>;

          // Combine repeated medicine entries before allocating stock.
          const quantities = new Map<string, number>();

          for (const item of data.items) {
            quantities.set(
              item.medicineId,
              (quantities.get(item.medicineId) || 0) + item.quantity
            );
          }

          const medicines = await tx.medicine.findMany({
            where: {
              id: { in: [...quantities.keys()] },
              isActive: true,
            },
          });

          if (medicines.length !== quantities.size) {
            throw new SyncConflictError(
              "One or more selected medicines are unavailable."
            );
          }

          const today = new Date();
          today.setUTCHours(0, 0, 0, 0);

          if (data.customerId) {
            const customer = await tx.customer.findFirst({
              where: {
                id: data.customerId,
                isActive: true,
              },
              select: { id: true },
            });

            if (!customer) {
              throw new SyncConflictError(
                "The selected customer is unavailable."
              );
            }
          }

          const allocations: {
            medicineId: string;
            batchId: string;
            quantity: number;
            unitPrice: number;
            unitCost: number;
          }[] = [];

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

              throw new SyncConflictError(
                `Insufficient stock for ${medicine?.name || "a selected medicine"}. Available: ${allocationPlan.available}.`
              );
            }

            const batchesById = new Map(
              batches.map((batch) => [batch.id, batch])
            );

            for (const allocation of allocationPlan.allocations) {
              const batch = batchesById.get(allocation.batchId);

              if (!batch) {
                throw new SyncConflictError(
                  "An allocated stock batch is no longer available."
                );
              }

              const updated = await tx.batch.updateMany({
                where: {
                  id: batch.id,
                  quantityAvailable: { gte: allocation.quantity },
                },
                data: {
                  quantityAvailable: {
                    decrement: allocation.quantity,
                  },
                },
              });

              if (updated.count !== 1) {
                throw new SyncConflictError(
                  "Stock changed while synchronizing. Review this sale before retrying."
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
                quantity: allocation.quantity,
                unitPrice: unitPriceCents / 100,
                unitCost: unitCostCents / 100,
              });

              subtotalCents += allocation.quantity * unitPriceCents;
            }

            if (allocationPlan.remaining > 0) {
              throw new SyncConflictError(
                "Unable to allocate the requested stock."
              );
            }
          }

          const discountCents = Math.round(data.discount * 100);
          const amountReceivedCents = Math.round(data.amountReceived * 100);

          if (discountCents > subtotalCents) {
            throw new SyncConflictError(
              "The discount exceeds the current sale subtotal."
            );
          }

          const totalCents = subtotalCents - discountCents;

          if (amountReceivedCents > totalCents) {
            throw new SyncConflictError(
              "The amount received exceeds the recalculated sale total."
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
          const receiptNumber = `SALE-${Date.now()}-${randomUUID().slice(0, 8)}`;

          const sale = await tx.sale.create({
            data: {
              receiptNumber,
              status: "COMPLETED",
              subtotal,
              discount,
              tax: 0,
              total,
              paymentMethod: data.paymentMethod,
              paymentStatus,
              customerId: data.customerId || null,
              cashierId: user.id,
            },
          });

          if (amountReceivedCents > 0) {
            await tx.payment.create({
              data: {
                saleId: sale.id,
                amount: amountReceived,
                method: data.paymentMethod,
                receivedById: user.id,
                notes: "Initial offline POS payment",
              },
            });
          }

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
                userId: user.id,
                movementType: "SALE",
                quantityChange: -allocation.quantity,
                reason: `Offline sale ${receiptNumber}`,
              },
            });
          }

          await tx.auditLog.create({
            data: {
              userId: user.id,
              action: "OFFLINE_SALE_SYNCED",
              entityType: "SALE",
              entityId: sale.id,
              details: {
                clientRequestId: id,
                receiptNumber,
                subtotal,
                discount,
                total,
                amountReceived,
                paymentStatus,
                paymentMethod: data.paymentMethod,
                customerId: data.customerId || null,
                itemCount: allocations.length,
              },
            },
          });

          serverResult = {
            saleId: sale.id,
            receiptNumber,
            total,
            paymentStatus,
          };
        } else if (type === "PAYMENT") {
          const data = payload as z.infer<typeof paymentPayloadSchema>;

          const sale = await tx.sale.findUnique({
            where: { id: data.saleId },
            include: {
              payments: true,
              refund: true,
            },
          });

          if (!sale || sale.status !== "COMPLETED") {
            throw new SyncConflictError(
              "This sale cannot receive the offline payment."
            );
          }

          if (sale.refund) {
            throw new SyncConflictError(
              "A refunded sale cannot receive payments."
            );
          }

          const totalCents = Math.round(
            Number(sale.total.toString()) * 100
          );

          const paidCents = sale.payments.reduce(
            (sum, payment) =>
              sum + Math.round(Number(payment.amount.toString()) * 100),
            0
          );

          const balanceCents = totalCents - paidCents;
          const amountCents = Math.round(data.amount * 100);

          if (balanceCents <= 0) {
            throw new SyncConflictError(
              "This sale has already been fully paid."
            );
          }

          if (amountCents > balanceCents) {
            throw new SyncConflictError(
              `Payment exceeds the current outstanding balance of ${(balanceCents / 100).toFixed(2)}.`
            );
          }

          const newPaidCents = paidCents + amountCents;
          const paymentStatus =
            newPaidCents === totalCents ? "PAID" : "PARTIAL";

          const payment = await tx.payment.create({
            data: {
              saleId: sale.id,
              amount: amountCents / 100,
              method: data.method,
              reference: data.reference || null,
              notes: data.notes || "Offline payment synchronized",
              receivedById: user.id,
            },
            select: { id: true },
          });

          await tx.sale.update({
            where: { id: sale.id },
            data: { paymentStatus },
          });

          await tx.auditLog.create({
            data: {
              userId: user.id,
              action: "OFFLINE_PAYMENT_SYNCED",
              entityType: "SALE",
              entityId: sale.id,
              details: {
                clientRequestId: id,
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

          serverResult = {
            saleId: sale.id,
            paymentId: payment.id,
            receiptNumber: sale.receiptNumber,
            remainingBalance: (balanceCents - amountCents) / 100,
            paymentStatus,
          };
        } else {
          const data = payload as z.infer<typeof stockReceiptPayloadSchema>;

          const expiryDate = new Date(
            `${data.expiryDate}T00:00:00.000Z`
          );

          if (
            Number.isNaN(expiryDate.getTime()) ||
            expiryDate.toISOString().slice(0, 10) !== data.expiryDate
          ) {
            throw new SyncConflictError("The expiry date is invalid.");
          }

          const today = new Date();
          today.setUTCHours(0, 0, 0, 0);

          if (expiryDate <= today) {
            throw new SyncConflictError(
              "The batch expiry date must be in the future."
            );
          }

          if (data.sellingPrice < data.purchasePrice) {
            throw new SyncConflictError(
              "Selling price should not be lower than purchase price."
            );
          }

          const [medicine, supplier] = await Promise.all([
            tx.medicine.findFirst({
              where: {
                id: data.medicineId,
                isActive: true,
              },
              select: { id: true, name: true },
            }),
            tx.supplier.findFirst({
              where: {
                id: data.supplierId,
                isActive: true,
              },
              select: { id: true, name: true },
            }),
          ]);

          if (!medicine) {
            throw new SyncConflictError(
              "The selected medicine was not found or is inactive."
            );
          }

          if (!supplier) {
            throw new SyncConflictError(
              "The selected supplier was not found or is inactive."
            );
          }

          const existingBatch = await tx.batch.findUnique({
            where: {
              medicineId_batchNumber: {
                medicineId: data.medicineId,
                batchNumber: data.batchNumber,
              },
            },
            select: { id: true },
          });

          if (existingBatch) {
            throw new SyncConflictError(
              "This batch number already exists for this medicine."
            );
          }

          let batch;

          try {
            batch = await tx.batch.create({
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
                    reason: `Offline stock receipt synchronized (${id})`,
                    medicine: {
                      connect: { id: medicine.id },
                    },
                    user: {
                      connect: { id: user.id },
                    },
                  },
                },
              },
              select: {
                id: true,
                batchNumber: true,
              },
            });
          } catch (createError) {
            if (getErrorCode(createError) === "P2002") {
              throw new SyncConflictError(
                "This batch number already exists for this medicine."
              );
            }

            throw createError;
          }

          await tx.auditLog.create({
            data: {
              userId: user.id,
              action: "OFFLINE_STOCK_RECEIPT_SYNCED",
              entityType: "BATCH",
              entityId: batch.id,
              details: {
                clientRequestId: id,
                medicineId: medicine.id,
                medicineName: medicine.name,
                supplierId: supplier.id,
                supplierName: supplier.name,
                batchNumber: batch.batchNumber,
                expiryDate: data.expiryDate,
                quantityReceived: data.quantityReceived,
                purchasePrice: data.purchasePrice,
                sellingPrice: data.sellingPrice,
              },
            },
          });

          serverResult = {
            batchId: batch.id,
            medicineId: medicine.id,
            batchNumber: batch.batchNumber,
            quantityReceived: data.quantityReceived,
          };
        }

        await tx.offlineSyncRequest.update({
          where: { clientRequestId: id },
          data: {
            status: "SYNCED",
            result: serverResult,
            processedAt: new Date(),
          },
        });

        return serverResult;
      },
      {
        isolationLevel: "Serializable",
        maxWait: 10_000,
        timeout: 20_000,
      }
    );

    return NextResponse.json({
      id,
      status: "SYNCED",
      result,
    });
  } catch (error) {
    if (error instanceof SyncConflictError) {
      try {
        await prisma.offlineSyncRequest.create({
          data: {
            clientRequestId: id,
            userId: user.id,
            transactionType: type,
            payloadHash,
            status: "CONFLICT",
            lastError: error.message,
            result: {
              code: "BUSINESS_CONFLICT",
              message: error.message,
            },
            processedAt: new Date(),
          },
        });
      } catch (recordError) {
        if (getErrorCode(recordError) === "P2002") {
          const previous = await existingRequestResponse(
            id,
            user.id,
            type,
            payloadHash
          );

          if (previous) return previous;
        }

        return NextResponse.json(
          { id, status: "FAILED", message: "Could not record the synchronization conflict." },
          { status: 500 }
        );
      }

      return NextResponse.json(
        {
          id,
          status: "CONFLICT",
          message: error.message,
        },
        { status: 409 }
      );
    }

    if (getErrorCode(error) === "P2002") {
      const previous = await existingRequestResponse(
        id,
        user.id,
        type,
        payloadHash
      );

      if (previous) return previous;
    }

    if (getErrorCode(error) === "P2034") {
      return NextResponse.json(
        {
          id,
          status: "RETRY",
          retryable: true,
          message: "A concurrent database transaction occurred. Retry synchronization.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        id,
        status: "FAILED",
        retryable: true,
        message: "The transaction could not be synchronized. It remains in the local queue.",
      },
      { status: 500 }
    );
  }
}