
"use server";

import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const expenseCategories = [
  "RENT",
  "SALARIES",
  "UTILITIES",
  "TRANSPORT",
  "SUPPLIES",
  "MAINTENANCE",
  "MARKETING",
  "OTHER",
] as const;

const paymentMethods = [
  "CASH",
  "MOBILE_MONEY",
  "CARD",
  "BANK_TRANSFER",
  "OTHER",
] as const;

const expenseSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(120),
  description: z.string().trim().max(500).optional(),
  amount: z.coerce
    .number()
    .finite()
    .positive("Amount must be greater than zero")
    .max(9999999999.99),
  category: z.enum(expenseCategories),
  paymentMethod: z.enum(paymentMethods),
  reference: z.string().trim().max(100).optional(),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const expenseIdSchema = z.string().uuid();

function parseExpenseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Please enter a valid expense date.");
  }

  return date;
}

function getExpenseFormData(formData: FormData) {
  return expenseSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    amount: formData.get("amount"),
    category: formData.get("category"),
    paymentMethod: formData.get("paymentMethod"),
    reference: formData.get("reference") || undefined,
    expenseDate: formData.get("expenseDate"),
  });
}

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  return cents / 100;
}

export async function createExpense(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsed = getExpenseFormData(formData);

  if (!parsed.success) {
    throw new Error("Please check all expense details.");
  }

  const data = parsed.data;
  const expenseDate = parseExpenseDate(data.expenseDate);
  const amount = fromCents(toCents(data.amount));

  await prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        title: data.title,
        description: data.description || null,
        amount,
        category: data.category,
        paymentMethod: data.paymentMethod,
        reference: data.reference || null,
        expenseDate,
        recordedById: user.userId,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "CREATE",
        entityType: "EXPENSE",
        entityId: expense.id,
        details: {
          title: expense.title,
          amount: expense.amount.toString(),
          category: expense.category,
          paymentMethod: expense.paymentMethod,
          expenseDate: expense.expenseDate.toISOString(),
        },
      },
    });
  });

  revalidatePath("/expenses");
  revalidatePath("/reports");

  redirect("/expenses");
}

export async function updateExpense(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsedId = expenseIdSchema.safeParse(
    formData.get("expenseId")
  );

  if (!parsedId.success) {
    throw new Error("Invalid expense record.");
  }

  const parsed = getExpenseFormData(formData);

  if (!parsed.success) {
    throw new Error("Please check all expense details.");
  }

  const data = parsed.data;
  const expenseDate = parseExpenseDate(data.expenseDate);
  const amount = fromCents(toCents(data.amount));

  await prisma.$transaction(async (tx) => {
    const existing = await tx.expense.findUnique({
      where: { id: parsedId.data },
    });

    if (!existing) {
      throw new Error("Expense record not found.");
    }

    const updated = await tx.expense.update({
      where: { id: existing.id },
      data: {
        title: data.title,
        description: data.description || null,
        amount,
        category: data.category,
        paymentMethod: data.paymentMethod,
        reference: data.reference || null,
        expenseDate,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "UPDATE",
        entityType: "EXPENSE",
        entityId: updated.id,
        details: {
          previous: {
            title: existing.title,
            description: existing.description,
            amount: existing.amount.toString(),
            category: existing.category,
            paymentMethod: existing.paymentMethod,
            reference: existing.reference,
            expenseDate: existing.expenseDate.toISOString(),
          },
          updated: {
            title: updated.title,
            description: updated.description,
            amount: updated.amount.toString(),
            category: updated.category,
            paymentMethod: updated.paymentMethod,
            reference: updated.reference,
            expenseDate: updated.expenseDate.toISOString(),
          },
        },
      },
    });
  });

  revalidatePath("/expenses");
  revalidatePath("/reports");

  redirect("/expenses");
}

export async function deleteExpense(formData: FormData) {
  const user = await requireRole(["ADMIN", "MANAGER"]);

  const parsedId = expenseIdSchema.safeParse(
    formData.get("expenseId")
  );

  if (!parsedId.success) {
    throw new Error("Invalid expense record.");
  }

  await prisma.$transaction(async (tx) => {
    const expense = await tx.expense.findUnique({
      where: { id: parsedId.data },
    });

    if (!expense) {
      throw new Error("Expense record not found.");
    }

    // Preserve the complete record in the audit log before deletion.
    await tx.auditLog.create({
      data: {
        userId: user.userId,
        action: "DELETE",
        entityType: "EXPENSE",
        entityId: expense.id,
        details: {
          title: expense.title,
          description: expense.description,
          amount: expense.amount.toString(),
          category: expense.category,
          paymentMethod: expense.paymentMethod,
          reference: expense.reference,
          expenseDate: expense.expenseDate.toISOString(),
          recordedById: expense.recordedById,
        },
      },
    });

    await tx.expense.delete({
      where: { id: expense.id },
    });
  });

  revalidatePath("/expenses");
  revalidatePath("/reports");

  redirect("/expenses");
}
