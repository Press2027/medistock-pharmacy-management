
import { connection } from "next/server";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ExpensesManager from "./expenses-manager";

export const instant = false;

export default async function ExpensesPage() {
  await connection();

  const user = await requireSession();

  const canManage = ["ADMIN", "MANAGER"].includes(user.role);

  const [expenses, settings] = await Promise.all([
    prisma.expense.findMany({
      orderBy: [
        { expenseDate: "desc" },
        { createdAt: "desc" },
      ],
      include: {
        recordedBy: {
          select: {
            name: true,
          },
        },
      },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const currency = settings?.currency ?? "SSP";

  const expenseRecords = expenses.map((expense) => ({
    id: expense.id,
    title: expense.title,
    description: expense.description,
    amount: expense.amount.toString(),
    category: expense.category,
    paymentMethod: expense.paymentMethod,
    reference: expense.reference,
    expenseDate: expense.expenseDate.toISOString().slice(0, 10),
    recordedBy: expense.recordedBy.name,
  }));

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Expense Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Record, monitor, and manage pharmacy operational expenses.
        </p>
      </div>

      <ExpensesManager
        expenses={expenseRecords}
        canManage={canManage}
        today={today}
        currency={currency}
      />
    </div>
  );
}
