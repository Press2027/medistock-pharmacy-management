import { connection } from "next/server";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Clock,
  Package,
  Pill,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const instant = false;

const money = (value: number, currency: string) =>
  `${currency} ${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const dateLabel = (date: Date) =>
  date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "Africa/Juba",
  });

const dateTimeLabel = (date: Date) =>
  date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Juba",
  });

const percentageChange = (current: number, previous: number) => {
  if (previous === 0) {
    return current > 0 ? 100 : 0;
  }

  return ((current - previous) / previous) * 100;
};

export default async function DashboardPage() {
  await connection();

  const now = new Date();

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const monthStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  );

  const nextMonthStart = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1
  );


  const expiryLimit = new Date(today);
  expiryLimit.setDate(expiryLimit.getDate() + 30);

  const chartStart = new Date(today);
  chartStart.setDate(chartStart.getDate() - 6);

  const [
    activeMedicineCount,
    todaySales,
    monthSales,
    previousMonthSales,
    medicines,
    recentSales,
    expiringBatches,
    monthExpenses,
    settings,
  ] = await Promise.all([
    prisma.medicine.count({
      where: { isActive: true },
    }),

    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
      select: {
        total: true,
      },
    }),

    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: {
          gte: monthStart,
          lt: nextMonthStart,
        },
      },
           include: {
        cashier: {
          select: {
            id: true,
            name: true,
          },
        },
        items: {
          include: {
            medicine: {
              select: {
                name: true,
                category: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),

        prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: {
          gte: monthStart,
          lt: nextMonthStart,
        },
      },
      include: {
        cashier: {
          select: {
            id: true,
            name: true,
          },
        },
        items: {
          include: {
            medicine: {
              select: {
                name: true,
                category: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),
    prisma.medicine.findMany({
      where: { isActive: true },
      include: {
        category: {
          select: { name: true },
        },
        batches: {
          where: {
            quantityAvailable: { gt: 0 },
            expiryDate: { gte: today },
          },
          select: {
            quantityAvailable: true,
            purchasePrice: true,
            expiryDate: true,
            batchNumber: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),

    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: { gte: chartStart },
      },
      include: {
        cashier: {
          select: { name: true },
        },
        items: {
          include: {
            medicine: {
              select: { name: true },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 8,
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
        medicine: {
          select: {
            name: true,
            sku: true,
          },
        },
      },
      orderBy: {
        expiryDate: "asc",
      },
      take: 8,
    }),

    prisma.expense.findMany({
      where: {
        expenseDate: {
          gte: monthStart,
          lt: nextMonthStart,
        },
      },
      select: { amount: true },
    }),

    prisma.pharmacySettings.findUnique({
      where: { id: "default" },
      select: { currency: true },
    }),
  ]);

  const currency = settings?.currency ?? "SSP";

  const todayRevenue = todaySales.reduce(
    (sum, sale) => sum + Number(sale.total),
    0
  );

  const monthRevenue = monthSales.reduce(
    (sum, sale) => sum + Number(sale.total),
    0
  );

  const previousMonthRevenue = previousMonthSales.reduce(
    (sum, sale) => sum + Number(sale.total),
    0
  );

  const grossProfit = monthSales.reduce((sum, sale) => {
    const itemProfit = sale.items.reduce(
      (itemTotal, item) =>
        itemTotal +
        (Number(item.unitPrice) - Number(item.unitCost)) *
          item.quantity,
      0
    );

    return sum + itemProfit - Number(sale.discount);
  }, 0);

  const totalMonthExpenses = monthExpenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  );

  const netProfit = grossProfit - totalMonthExpenses;

  const totalStock = medicines.reduce(
    (total, medicine) =>
      total +
      medicine.batches.reduce(
        (sum, batch) => sum + batch.quantityAvailable,
        0
      ),
    0
  );

  const inventoryValue = medicines.reduce(
    (total, medicine) =>
      total +
      medicine.batches.reduce(
        (sum, batch) =>
          sum +
          Number(batch.purchasePrice) *
            batch.quantityAvailable,
        0
      ),
    0
  );

  const lowStockMedicines = medicines
    .map((medicine) => {
      const stock = medicine.batches.reduce(
        (sum, batch) => sum + batch.quantityAvailable,
        0
      );

      return {
        id: medicine.id,
        name: medicine.name,
        sku: medicine.sku,
        stock,
        minimumStock: medicine.minimumStock,
      };
    })
    .filter(
      (medicine) => medicine.stock <= medicine.minimumStock
    )
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 8);

  const topMedicineMap = new Map<
    string,
    { name: string; category: string; quantity: number; revenue: number }
  >();

  for (const sale of monthSales) {
    for (const item of sale.items) {
      const existing = topMedicineMap.get(item.medicineId);

      if (existing) {
        existing.quantity += item.quantity;
        existing.revenue += Number(item.lineTotal);
      } else {
        topMedicineMap.set(item.medicineId, {
          name: item.medicine.name,
          category: item.medicine.category.name,
          quantity: item.quantity,
          revenue: Number(item.lineTotal),
        });
      }
    }
  }

  const topMedicines = Array.from(topMedicineMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const salesByDay = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(chartStart);
    date.setDate(date.getDate() + index);

    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);

    const revenue = monthSales
      .filter(
        (sale) =>
          sale.createdAt >= date &&
          sale.createdAt < nextDate
      )
      .reduce((sum, sale) => sum + Number(sale.total), 0);

    return {
      date: dateLabel(date),
      revenue,
    };
  });

  const maximumDailyRevenue = Math.max(
    ...salesByDay.map((day) => day.revenue),
    1
  );

  const revenueChange = percentageChange(
    monthRevenue,
    previousMonthRevenue
  );

  const stats = [
    {
      title: "Today's Revenue",
      value: money(todayRevenue, currency),
      description: `${todaySales.length} completed transactions`,
      icon: Wallet,
      color: "bg-blue-50 text-blue-700",
    },
    {
      title: "Monthly Revenue",
      value: money(monthRevenue, currency),
      description: "Current month sales",
      icon: TrendingUp,
      color: "bg-teal-50 text-teal-700",
    },
    {
      title: "Gross Profit",
      value: money(grossProfit, currency),
      description: "Current month before expenses",
      icon: BarChart3,
      color: "bg-green-50 text-green-700",
    },
    {
      title: "Operating Expenses",
      value: money(totalMonthExpenses, currency),
      description: "Current month expenses",
      icon: Wallet,
      color: "bg-orange-50 text-orange-700",
    },
    {
      title: "Net Profit",
      value: money(netProfit, currency),
      description: "Gross profit after expenses",
      icon: TrendingUp,
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      title: "Active Medicines",
      value: activeMedicineCount.toLocaleString(),
      description: "Registered active medicines",
      icon: Pill,
      color: "bg-purple-50 text-purple-700",
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pharmacy performance, sales, and inventory overview.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-sm">
          <CalendarDays size={17} className="text-teal-600" />
          {now.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "long",
            year: "numeric",
            timeZone: "Africa/Juba",
          })}
        </div>
      </div>

      {/* Main statistics */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {stat.title}
                </p>

                <div className={`rounded-lg p-3 ${stat.color}`}>
                  <Icon size={21} />
                </div>
              </div>

              <h2 className="mt-5 text-2xl font-bold text-slate-900">
                {stat.value}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {stat.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Revenue and inventory overview */}
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                Sales Revenue
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Daily completed sales over the last seven days.
              </p>
            </div>

            <div className="rounded-lg bg-teal-50 p-2 text-teal-700">
              <Activity size={20} />
            </div>
          </div>

          <div className="mt-7 flex h-52 items-end gap-3 sm:gap-5">
            {salesByDay.map((day) => {
              const height =
                day.revenue > 0
                  ? Math.max(
                      (day.revenue / maximumDailyRevenue) * 100,
                      5
                    )
                  : 2;

              return (
                <div
                  key={day.date}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="max-w-full truncate text-[10px] text-slate-500">
                    {day.revenue > 0
                      ? money(day.revenue, currency)
                      : ""}
                  </span>

                  <div className="flex h-36 w-full items-end overflow-hidden rounded-t-md bg-slate-50">
                    <div
                      className="w-full rounded-t-md bg-teal-500 transition-all"
                      style={{ height: `${height}%` }}
                      title={`${day.date}: ${money(day.revenue, currency)}`}
                    />
                  </div>

                  <span className="text-xs text-slate-500">
                    {day.date}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">
                Revenue Comparison
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Current month vs previous month.
              </p>
            </div>
            <TrendingUp size={20} className="text-teal-600" />
          </div>

          <p className="mt-7 text-2xl font-bold text-slate-900">
            {money(monthRevenue, currency)}
          </p>

          <div className="mt-3 flex items-center gap-2">
            {revenueChange >= 0 ? (
              <ArrowUpRight size={18} className="text-green-600" />
            ) : (
              <ArrowDownRight size={18} className="text-red-600" />
            )}

            <span
              className={`text-sm font-semibold ${
                revenueChange >= 0
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {Math.abs(revenueChange).toFixed(1)}%
            </span>

            <span className="text-xs text-slate-500">
              compared with previous month
            </span>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">
              Previous month revenue
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-700">
              {money(previousMonthRevenue, currency)}
            </p>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">
              Monthly inventory value
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-700">
              {money(inventoryValue, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Based on available, unexpired stock at purchase cost.
            </p>
          </div>
        </section>
      </div>

      {/* Inventory overview */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Available Stock
            </p>
            <Package size={21} className="text-purple-600" />
          </div>
          <p className="mt-4 text-2xl font-bold text-slate-900">
            {totalStock.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Units in unexpired batches
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Low Stock Medicines
            </p>
            <AlertTriangle size={21} className="text-amber-600" />
          </div>
          <p className="mt-4 text-2xl font-bold text-slate-900">
            {lowStockMedicines.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Medicines at or below minimum stock
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Expiring Batches
            </p>
            <Clock size={21} className="text-red-600" />
          </div>
          <p className="mt-4 text-2xl font-bold text-slate-900">
            {expiringBatches.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Batches expiring within 30 days
          </p>
        </div>
      </div>

      {/* Recent sales and top medicines */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Recent Sales
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Latest completed transactions.
              </p>
            </div>
            <ShoppingCart size={20} className="text-teal-600" />
          </div>

          {recentSales.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No sales transactions have been recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Receipt</th>
                    <th className="px-5 py-3 font-medium">Cashier</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 text-right font-medium">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-800">
                        {sale.receiptNumber}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {sale.cashier.name}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500">
                        {dateTimeLabel(sale.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-800">
                        {money(Number(sale.total), currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Top-Selling Medicines
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Best-performing medicines this month.
              </p>
            </div>
            <TrendingUp size={20} className="text-teal-600" />
          </div>

          {topMedicines.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No medicine sales recorded this month.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topMedicines.map((medicine, index) => (
                <div
                  key={medicine.name}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-sm font-bold text-teal-700">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {medicine.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {medicine.category} Â· {medicine.quantity} sold
                      </p>
                    </div>
                  </div>

                  <p className="shrink-0 text-sm font-semibold text-slate-800">
                    {money(medicine.revenue, currency)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Inventory alerts */}
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Low Stock Alerts
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Medicines requiring restocking.
              </p>
            </div>
            <AlertTriangle size={20} className="text-amber-600" />
          </div>

          {lowStockMedicines.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No low-stock medicines. Inventory levels look good.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockMedicines.map((medicine) => (
                <div
                  key={medicine.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {medicine.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      SKU: {medicine.sku}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-red-600">
                      {medicine.stock} remaining
                    </p>
                    <p className="text-xs text-slate-500">
                      Minimum: {medicine.minimumStock}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Expiry Alerts
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Stock expiring within the next 30 days.
              </p>
            </div>
            <Clock size={20} className="text-red-600" />
          </div>

          {expiringBatches.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              No batches are due to expire within the next 30 days.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {expiringBatches.map((batch) => (
                <div
                  key={batch.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {batch.medicine.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Batch: {batch.batchNumber}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-red-600">
                      {batch.quantityAvailable} units
                    </p>
                    <p className="text-xs text-slate-500">
                      Expires: {dateLabel(batch.expiryDate)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
