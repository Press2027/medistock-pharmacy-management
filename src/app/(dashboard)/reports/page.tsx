
import { connection } from "next/server";
import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  Wallet,
  Package,
  AlertTriangle,
  CalendarDays,
  Pill,
  CreditCard,
  Receipt,
  TrendingDown,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import SalesChart from "./sales-chart";
import ReportsFilters from "./reports-filters";

export const instant = false;

type SearchParams = {
  period?: string;
  startDate?: string;
  endDate?: string;
};

const money = (value: number, currency: string) =>
  `${currency} ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const label = (value: string) =>
  value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const validDate = (value?: string) =>
  !!value &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(new Date(`${value}T00:00:00`).getTime());

export default async function ReportsPage({
  searchParams,
}: {
  searchParams?: Promise<SearchParams>;
}) {
  await connection();

  const now = new Date();
  const params = await searchParams;

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const selectedPeriod = ["today", "week", "month", "custom"].includes(
    params?.period || ""
  )
    ? params!.period!
    : "month";

  let startDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  );

  let endDate = new Date(tomorrow);

  if (selectedPeriod === "today") {
    startDate = new Date(today);
  } else if (selectedPeriod === "week") {
    startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 6);
  } else if (selectedPeriod === "custom") {
    if (
      validDate(params?.startDate) &&
      validDate(params?.endDate)
    ) {
      const customStart = new Date(`${params!.startDate}T00:00:00`);
      const customEnd = new Date(`${params!.endDate}T00:00:00`);

      if (customEnd >= customStart) {
        startDate = customStart;
        endDate = new Date(customEnd);
        endDate.setDate(endDate.getDate() + 1);
      }
    }
  }

  const chartStart = new Date(today);
  chartStart.setDate(chartStart.getDate() - 6);

  const expiryLimit = new Date(today);
  expiryLimit.setDate(expiryLimit.getDate() + 30);

  const periodWhere = {
    gte: startDate,
    lt: endDate,
  };

  const [
    todaySales,
    periodSales,
    periodPayments,
    periodRefunds,
    periodExpenses,
    outstandingSales,
    recentSales,
    medicines,
    expiringBatches,
    periodSupplierPayments,
    receivedPurchases,
    settings,
  ] = await Promise.all([
    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
      include: { items: true },
    }),

    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: periodWhere,
      },
      include: {
        items: true,
        payments: {
          select: { amount: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),

    prisma.payment.findMany({
      where: {
        createdAt: periodWhere,
      },
      select: {
        amount: true,
        method: true,
      },
    }),

    prisma.refund.findMany({
      where: {
        createdAt: periodWhere,
      },
      select: {
        amount: true,
        method: true,
      },
    }),

    prisma.expense.findMany({
      where: {
        expenseDate: periodWhere,
      },
      select: {
        amount: true,
        category: true,
        paymentMethod: true,
      },
    }),

    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
      },
      select: {
        id: true,
        receiptNumber: true,
        createdAt: true,
        total: true,
        customer: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        payments: {
          select: { amount: true },
        },
      },
    }),

    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: { gte: chartStart },
      },
      include: { items: true },
      orderBy: { createdAt: "asc" },
    }),

    prisma.medicine.findMany({
      where: { isActive: true },
      include: {
        category: true,
        batches: {
          where: {
            quantityAvailable: { gt: 0 },
            expiryDate: { gte: today },
          },
        },
      },
      orderBy: { name: "asc" },
    }),

    prisma.batch.findMany({
      where: {
        quantityAvailable: { gt: 0 },
        expiryDate: {
          gte: today,
          lte: expiryLimit,
        },
      },
      include: {
        medicine: true,
        supplier: true,
      },
      orderBy: { expiryDate: "asc" },
    }),

    prisma.supplierPayment.findMany({
      where: {
        createdAt: periodWhere,
      },
      select: {
        amount: true,
        method: true,
      },
    }),

    prisma.purchase.findMany({
      where: {
        status: "RECEIVED",
      },
      select: {
        totalAmount: true,
        supplierPayments: {
          select: { amount: true },
        },
      },
    }),
    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const currency = settings?.currency ?? "SSP";

  const calculateRevenue = (sales: typeof todaySales) =>
    sales.reduce(
      (total, sale) => total + Number(sale.total),
      0
    );

  const calculateProfit = (sales: typeof todaySales) =>
    sales.reduce((total, sale) => {
      const grossProfit = sale.items.reduce(
        (itemTotal, item) =>
          itemTotal +
          (Number(item.unitPrice) - Number(item.unitCost)) *
            item.quantity,
        0
      );

      return total + grossProfit - Number(sale.discount);
    }, 0);

  const todayRevenue = calculateRevenue(todaySales);
  const periodRevenue = calculateRevenue(periodSales);
  const grossProfit = calculateProfit(periodSales);

  const paymentsReceived = periodPayments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0
  );

  const refundsIssued = periodRefunds.reduce(
    (sum, refund) => sum + Number(refund.amount),
    0
  );

  const totalExpenses = periodExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  );


  const supplierPaymentsMade = periodSupplierPayments.reduce(
    (sum, payment) => sum + Number(payment.amount),
    0
  );

  const outstandingSupplierBalance = receivedPurchases.reduce(
    (sum, purchase) => {
      const paid = purchase.supplierPayments.reduce(
        (paymentTotal, payment) =>
          paymentTotal + Number(payment.amount),
        0
      );

      return sum + Math.max(Number(purchase.totalAmount) - paid, 0);
    },
    0
  );
  const netCollections = paymentsReceived - refundsIssued;
  const netProfit = grossProfit - totalExpenses;

  const outstandingBalance = outstandingSales.reduce(
    (sum, sale) => {
      const paid = sale.payments.reduce(
        (paymentTotal, payment) =>
          paymentTotal + Number(payment.amount),
        0
      );

      return sum + Math.max(Number(sale.total) - paid, 0);
    },
    0
  );

  const customerDebtMap = new Map<
    string,
    {
      customerId: string;
      name: string;
      phone: string | null;
      balance: number;
      saleCount: number;
      oldestDate: Date;
      sales: {
        id: string;
        receiptNumber: string;
        balance: number;
        createdAt: Date;
      }[];
    }
  >();

  for (const sale of outstandingSales) {
    const paid = sale.payments.reduce(
      (paymentTotal, payment) =>
        paymentTotal + Number(payment.amount),
      0
    );

    const balance = Math.max(Number(sale.total) - paid, 0);

    if (balance <= 0 || !sale.customer) {
      continue;
    }

    const existing = customerDebtMap.get(sale.customer.id);

    if (existing) {
      existing.balance += balance;
      existing.saleCount += 1;

      if (sale.createdAt < existing.oldestDate) {
        existing.oldestDate = sale.createdAt;
      }

      existing.sales.push({
        id: sale.id,
        receiptNumber: sale.receiptNumber,
        balance,
        createdAt: sale.createdAt,
      });
    } else {
      customerDebtMap.set(sale.customer.id, {
        customerId: sale.customer.id,
        name: sale.customer.name,
        phone: sale.customer.phone,
        balance,
        saleCount: 1,
        oldestDate: sale.createdAt,
        sales: [
          {
            id: sale.id,
            receiptNumber: sale.receiptNumber,
            balance,
            createdAt: sale.createdAt,
          },
        ],
      });
    }
  }

  const customerDebts = Array.from(customerDebtMap.values())
    .map((customer) => ({
      ...customer,
      sales: customer.sales.sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
      ),
    }))
    .sort((a, b) => b.balance - a.balance);

  const registeredCustomerOutstanding = customerDebts.reduce(
    (sum, customer) => sum + customer.balance,
    0
  );
  const totalStock = medicines.reduce(
    (total, medicine) =>
      total +
      medicine.batches.reduce(
        (sum, batch) => sum + batch.quantityAvailable,
        0
      ),
    0
  );

  const lowStockMedicines = medicines.filter((medicine) => {
    const stock = medicine.batches.reduce(
      (sum, batch) => sum + batch.quantityAvailable,
      0
    );

    return stock <= medicine.minimumStock;
  });

  const expenseBreakdown = Array.from(
    periodExpenses.reduce((map, expense) => {
      map.set(
        expense.category,
        (map.get(expense.category) || 0) +
          Number(expense.amount)
      );

      return map;
    }, new Map<string, number>())
  )
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const paymentBreakdown = Array.from(
    periodPayments.reduce((map, payment) => {
      map.set(
        payment.method,
        (map.get(payment.method) || 0) +
          Number(payment.amount)
      );

      return map;
    }, new Map<string, number>())
  )
    .map(([method, amount]) => ({ method, amount }))
    .sort((a, b) => b.amount - a.amount);

  const supplierPaymentBreakdown = Array.from(
    periodSupplierPayments.reduce((map, payment) => {
      map.set(
        payment.method,
        (map.get(payment.method) || 0) + Number(payment.amount)
      );

      return map;
    }, new Map<string, number>())
  )
    .map(([method, amount]) => ({ method, amount }))
    .sort((a, b) => b.amount - a.amount);

  const expensePaymentBreakdown = Array.from(
    periodExpenses.reduce((map, expense) => {
      map.set(
        expense.paymentMethod,
        (map.get(expense.paymentMethod) || 0) +
          Number(expense.amount)
      );

      return map;
    }, new Map<string, number>())
  )
    .map(([method, amount]) => ({ method, amount }))
    .sort((a, b) => b.amount - a.amount);

  const topSellingMap = new Map<
    string,
    { name: string; quantity: number; revenue: number }
  >();

  for (const sale of periodSales) {
    for (const item of sale.items) {
      const existing = topSellingMap.get(item.medicineId);

      if (existing) {
        existing.quantity += item.quantity;
        existing.revenue += Number(item.lineTotal);
      } else {
        topSellingMap.set(item.medicineId, {
          name: item.medicineId,
          quantity: item.quantity,
          revenue: Number(item.lineTotal),
        });
      }
    }
  }

  const medicineNames = new Map(
    medicines.map((medicine) => [
      medicine.id,
      medicine.name,
    ])
  );

  const topSelling = Array.from(topSellingMap.values())
    .map((item) => ({
      ...item,
      name: medicineNames.get(item.name) || "Unknown medicine",
    }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const chartData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(chartStart);
    date.setDate(chartStart.getDate() + index);

    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);

    const revenue = recentSales
      .filter(
        (sale) =>
          sale.createdAt >= date &&
          sale.createdAt < nextDate
      )
      .reduce((sum, sale) => sum + Number(sale.total), 0);

    return {
      date: date.toLocaleDateString("en-US", {
        weekday: "short",
      }),
      revenue,
    };
  });

  const stats = [
    {
      title: "Today's Revenue",
      value: money(todayRevenue, currency),
      icon: Wallet,
      color: "bg-blue-100 text-blue-700",
    },
    {
      title: "Completed Sales Revenue",
      value: money(periodRevenue, currency),
      icon: TrendingUp,
      color: "bg-teal-100 text-teal-700",
    },
    {
      title: "Gross Profit",
      value: money(grossProfit, currency),
      icon: BarChart3,
      color: "bg-green-100 text-green-700",
    },
    {
      title: "Available Stock",
      value: totalStock.toLocaleString(),
      icon: Package,
      color: "bg-purple-100 text-purple-700",
    },
  ];

  const periodDescription =
    selectedPeriod === "today"
      ? "Today"
      : selectedPeriod === "week"
        ? "Last 7 days"
        : selectedPeriod === "custom"
          ? "Custom date range"
          : "This month";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor pharmacy sales, finances, and inventory performance.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600">
          <CalendarDays size={17} />
          {now.toLocaleDateString()}
        </div>
      </div>

      <ReportsFilters
        period={selectedPeriod}
        startDate={
          selectedPeriod === "custom"
            ? params?.startDate
            : undefined
        }
        endDate={
          selectedPeriod === "custom"
            ? params?.endDate
            : undefined
        }
      />

      <div id="reports-content" className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-semibold text-slate-700">
            Financial reporting period: {periodDescription}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {startDate.toLocaleDateString()} to
            {new Date(endDate.getTime() - 1).toLocaleDateString()}
          </p>
        </div>

        <div className="hidden" aria-hidden="true">
          <h2>Financial Summary</h2>
          <table>
            <thead><tr><th>Metric</th><th>Amount</th></tr></thead>
            <tbody>
              {stats.map((stat) => (
                <tr key={stat.title}>
                  <td>{stat.title}</td>
                  <td>{stat.value}</td>
                </tr>
              ))}
              {[
                ["Payments Received", paymentsReceived],
                ["Refunds Issued", refundsIssued],
                ["Net Collections", netCollections],
                ["Operating Expenses", totalExpenses],
                ["Net Profit", netProfit],
                ["Outstanding Balance", outstandingBalance],
                ["Supplier Payments Made", supplierPaymentsMade],
                ["Outstanding Supplier Balance", outstandingSupplierBalance],
              ].map(([name, value]) => (
                <tr key={String(name)}>
                  <td>{name}</td>
                  <td>{money(Number(value), currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Expense Breakdown</h2>
          <table>
            <thead><tr><th>Category</th><th>Amount</th><th>Percentage</th></tr></thead>
            <tbody>
              {expenseBreakdown.map((item) => (
                <tr key={item.category}>
                  <td>{label(item.category)}</td>
                  <td>{money(item.amount, currency)}</td>
                  <td>
                    {totalExpenses > 0
                      ? ((item.amount / totalExpenses) * 100).toFixed(1)
                      : "0.0"}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2>Payment Method Analysis</h2>
          <table>
            <thead><tr><th>Payment Method</th><th>Customer Payments</th><th>Expense Payments</th></tr></thead>
            <tbody>
              {Array.from(
                new Set([
                  ...paymentBreakdown.map((item) => item.method),
                  ...expensePaymentBreakdown.map((item) => item.method),
                ])
              ).map((method) => (
                <tr key={method}>
                  <td>{label(method)}</td>
                  <td>
                    {money(
                      paymentBreakdown.find((item) => item.method === method)?.amount ?? 0, currency)}
                  </td>
                  <td>
                    {money(
                      expensePaymentBreakdown.find((item) => item.method === method)?.amount ?? 0, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-500">
                    {stat.title}
                  </p>
                  <div className={`rounded-lg p-2 ${stat.color}`}>
                    <Icon size={20} />
                  </div>
                </div>

                <p className="mt-4 text-2xl font-bold text-slate-800">
                  {stat.value}
                </p>
              </div>
            );
          })}
        </div>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Financial Overview
            </h2>
            <p className="text-sm text-slate-500">
              Income, expenses, collections, and outstanding balances.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              {
                title: "Payments Received",
                value: paymentsReceived,
                icon: CreditCard,
                color: "text-blue-600 bg-blue-50",
              },
              {
                title: "Refunds Issued",
                value: refundsIssued,
                icon: TrendingDown,
                color: "text-red-600 bg-red-50",
              },
              {
                title: "Net Collections",
                value: netCollections,
                icon: Wallet,
                color: "text-teal-600 bg-teal-50",
              },
              {
                title: "Operating Expenses",
                value: totalExpenses,
                icon: Receipt,
                color: "text-orange-600 bg-orange-50",
              },
              {
                title: "Net Profit",
                value: netProfit,
                icon: TrendingUp,
                color: "text-green-600 bg-green-50",
              },
              {
                title: "Outstanding Balance",
                value: outstandingBalance,
                icon: AlertTriangle,
                color: "text-amber-600 bg-amber-50",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">
                      {item.title}
                    </p>
                    <div className={`rounded-lg p-2 ${item.color}`}>
                      <Icon size={19} />
                    </div>
                  </div>

                  <p className="mt-4 text-2xl font-bold text-slate-800">
                    {money(item.value, currency)}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">
            Net profit = gross profit from completed sales minus
            operating expenses recorded in this period. Refunds
            are shown separately in cash collections.
          </p>
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Customer Outstanding Balances
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Outstanding balances from completed sales linked to registered customers.
              Walk-in balances remain included in the overall outstanding balance above.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Customers with debt</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {customerDebts.length}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Outstanding sales</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {customerDebts.reduce((sum, customer) => sum + customer.saleCount, 0)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Registered customer debt</p>
              <p className="mt-1 text-2xl font-bold text-rose-700">
                {money(registeredCustomerOutstanding, currency)}
              </p>
            </div>
          </div>
          {customerDebts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center">
              <p className="font-medium text-slate-700">No outstanding customer balances.</p>
              <p className="mt-1 text-sm text-slate-500">
                Registered customers with unpaid completed sales will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Outstanding sales</th>
                    <th className="px-4 py-3">Oldest debt</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3">Receipts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerDebts.map((customer) => (
                    <tr key={customer.customerId} className="align-top">
                      <td className="px-4 py-4">
                        <Link
                          href={`/customers/${customer.customerId}`}
                          className="font-semibold text-teal-700 hover:underline"
                        >
                          {customer.name}
                        </Link>
                        <p className="mt-1 text-xs text-slate-500">
                          {customer.phone || "No phone recorded"}
                        </p>
                      </td>
                      <td className="px-4 py-4">{customer.saleCount}</td>
                      <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                        {customer.oldestDate.toLocaleDateString("en-GB")}
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-rose-700 whitespace-nowrap">
                        {money(customer.balance, currency)}
                      </td>
                      <td className="px-4 py-4">
                        <details className="group">
                          <summary className="cursor-pointer font-medium text-teal-700 hover:underline">
                            View {customer.sales.length} receipt(s)
                          </summary>
                          <div className="mt-3 space-y-2">
                            {customer.sales.map((sale) => (
                              <div
                                key={sale.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2"
                              >
                                <Link
                                  href={`/sales/${sale.id}/receipt`}
                                  className="text-xs font-medium text-teal-700 hover:underline"
                                >
                                  {sale.receiptNumber}
                                </Link>
                                <span className="text-xs font-semibold text-rose-700">
                                  {money(sale.balance, currency)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              Supplier Balances
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Supplier payments made during the selected period and balances on received purchases.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Payments made this period</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {money(supplierPaymentsMade, currency)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Outstanding supplier balance</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">
                {money(outstandingSupplierBalance, currency)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Received purchases with balance</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">
                {receivedPurchases.filter((purchase) => {
                  const paid = purchase.supplierPayments.reduce(
                    (sum, payment) => sum + Number(payment.amount),
                    0
                  );
                  return Number(purchase.totalAmount) - paid > 0;
                }).length}
              </p>
            </div>
          </div>
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-3 font-semibold text-slate-800">
              Supplier Payment Methods
            </h3>
            {supplierPaymentBreakdown.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                No supplier payments recorded for this period.
              </p>
            ) : (
              <div className="space-y-3">
                {supplierPaymentBreakdown.map((item) => (
                  <div key={item.method} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-4 py-3">
                    <span className="text-sm font-medium text-slate-700">
                      {label(item.method)}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {money(item.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-1 font-semibold text-slate-800">
              Expense Breakdown
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              Operating expenses by category.
            </p>

            {expenseBreakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No expenses recorded for this period.
              </p>
            ) : (
              <div className="space-y-4">
                {expenseBreakdown.map((item) => {
                  const percentage =
                    totalExpenses > 0
                      ? (item.amount / totalExpenses) * 100
                      : 0;

                  return (
                    <div key={item.category}>
                      <div className="mb-1 flex justify-between gap-3 text-sm">
                        <span className="font-medium text-slate-700">
                          {label(item.category)}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {money(item.amount, currency)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <p className="mt-1 text-right text-xs text-slate-400">
                        {percentage.toFixed(1)}%
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-1 font-semibold text-slate-800">
              Payment Method Analysis
            </h2>
            <p className="mb-4 text-sm text-slate-500">
              Customer payments received by payment method.
            </p>

            {paymentBreakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No payments received for this period.
              </p>
            ) : (
              <div className="space-y-4">
                {paymentBreakdown.map((item) => {
                  const percentage =
                    paymentsReceived > 0
                      ? (item.amount / paymentsReceived) * 100
                      : 0;

                  return (
                    <div key={item.method}>
                      <div className="mb-1 flex justify-between gap-3 text-sm">
                        <span className="font-medium text-slate-700">
                          {label(item.method)}
                        </span>
                        <span className="font-semibold text-slate-800">
                          {money(item.amount, currency)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-600"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <p className="mt-1 text-right text-xs text-slate-400">
                        {percentage.toFixed(1)}%
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="mb-3 text-sm font-semibold text-slate-700">
                Expense Payment Methods
              </h3>

              {expensePaymentBreakdown.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No expense payments recorded.
                </p>
              ) : (
                <div className="space-y-2">
                  {expensePaymentBreakdown.map((item) => (
                    <div
                      key={item.method}
                      className="flex justify-between gap-3 text-sm"
                    >
                      <span className="text-slate-600">
                        {label(item.method)}
                      </span>
                      <span className="font-medium text-slate-800">
                        {money(item.amount, currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="mb-5">
              <h2 className="font-semibold text-slate-800">
                Sales Performance
              </h2>
              <p className="text-sm text-slate-500">
                Daily revenue over the last seven days.
              </p>
            </div>

            <SalesChart data={chartData} currency={currency} />
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-800">
              Inventory Alerts
            </h2>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-lg bg-amber-50 p-4">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="text-amber-600" />
                  <span className="text-sm font-medium text-slate-700">
                    Low Stock
                  </span>
                </div>
                <span className="font-bold text-amber-700">
                  {lowStockMedicines.length}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-red-50 p-4">
                <div className="flex items-center gap-3">
                  <CalendarDays className="text-red-600" />
                  <span className="text-sm font-medium text-slate-700">
                    Expiring Soon
                  </span>
                </div>
                <span className="font-bold text-red-700">
                  {expiringBatches.length}
                </span>
              </div>
            </div>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold text-slate-800">
              Top Selling Medicines
            </h2>

            {topSelling.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No sales recorded for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-slate-500">
                      <th className="py-3">Medicine</th>
                      <th className="py-3 text-right">Units</th>
                      <th className="py-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topSelling.map((item) => (
                      <tr
                        key={item.name}
                        className="border-b last:border-0"
                      >
                        <td className="py-3 font-medium text-slate-700">
                          {item.name}
                        </td>
                        <td className="py-3 text-right">
                          {item.quantity}
                        </td>
                        <td className="py-3 text-right">
                          {money(item.revenue, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold text-slate-800">
              Low Stock Medicines
            </h2>

            {lowStockMedicines.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No low-stock medicines.
              </p>
            ) : (
              <div className="space-y-3">
                {lowStockMedicines.slice(0, 8).map((medicine) => {
                  const quantity = medicine.batches.reduce(
                    (sum, batch) => sum + batch.quantityAvailable,
                    0
                  );

                  return (
                    <div
                      key={medicine.id}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <Pill size={18} className="text-slate-400" />
                        <div>
                          <p className="text-sm font-medium text-slate-700">
                            {medicine.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            Minimum: {medicine.minimumStock}
                          </p>
                        </div>
                      </div>

                      <span className="rounded-lg bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700">
                        {quantity} left
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-slate-800">
            Batches Expiring Within 30 Days
          </h2>

          {expiringBatches.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No batches expiring within the next 30 days.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-slate-500">
                    <th className="py-3">Medicine</th>
                    <th className="py-3">Batch Number</th>
                    <th className="py-3">Supplier</th>
                    <th className="py-3">Expiry Date</th>
                    <th className="py-3 text-right">Quantity</th>
                  </tr>
                </thead>

                <tbody>
                  {expiringBatches.map((batch) => (
                    <tr
                      key={batch.id}
                      className="border-b last:border-0"
                    >
                      <td className="py-3 font-medium text-slate-700">
                        {batch.medicine.name}
                      </td>
                      <td className="py-3">{batch.batchNumber}</td>
                      <td className="py-3">{batch.supplier.name}</td>
                      <td className="py-3 text-red-600">
                        {batch.expiryDate.toLocaleDateString()}
                      </td>
                      <td className="py-3 text-right">
                        {batch.quantityAvailable}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
