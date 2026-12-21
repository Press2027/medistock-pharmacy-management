import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import {
  createCustomer,
  updateCustomer,
  toggleCustomerStatus,
} from "./actions";
import { Users, UserPlus, Search } from "lucide-react";

export const instant = false;

type CustomersPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
  }>;
};

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  await connection();

  const user = await requireSession();
  const params = await searchParams;

  const query = params.q?.trim() || "";
  const status = params.status || "all";

  const canCreate = ["ADMIN", "MANAGER", "CASHIER"].includes(user.role);
  const canManage = ["ADMIN", "MANAGER"].includes(user.role);

  const where = {
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query, mode: "insensitive" as const } },
            { email: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(status === "active"
      ? { isActive: true }
      : status === "inactive"
        ? { isActive: false }
        : {}),
  };

  const [customers, totalCustomers, activeCustomers, inactiveCustomers] =
    await Promise.all([
      prisma.customer.findMany({
        where,
        include: {
          _count: {
            select: { sales: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.customer.count(),
      prisma.customer.count({ where: { isActive: true } }),
      prisma.customer.count({ where: { isActive: false } }),
    ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Customer Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Register customers and manage their contact information and status.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-teal-50 px-4 py-2 text-sm font-medium text-teal-700">
          <Users size={18} />
          {totalCustomers} registered customers
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Total customers</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {totalCustomers}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Active customers</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {activeCustomers}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Inactive customers</p>
          <p className="mt-2 text-2xl font-bold text-slate-500">
            {inactiveCustomers}
          </p>
        </div>
      </div>

      {canCreate && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2">
            <UserPlus size={21} className="text-teal-700" />
            <h2 className="font-semibold text-slate-900">
              Register New Customer
            </h2>
          </div>

          <form action={createCustomer} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Customer name *
              </label>
              <input
                name="name"
                required
                minLength={2}
                maxLength={120}
                className="w-full rounded-lg border border-slate-300 p-2.5"
                placeholder="Full customer name"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Phone number
              </label>
              <input
                name="phone"
                maxLength={30}
                className="w-full rounded-lg border border-slate-300 p-2.5"
                placeholder="Phone number"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Email</label>
              <input
                name="email"
                type="email"
                className="w-full rounded-lg border border-slate-300 p-2.5"
                placeholder="customer@example.com"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">Address</label>
              <input
                name="address"
                maxLength={300}
                className="w-full rounded-lg border border-slate-300 p-2.5"
                placeholder="Customer address"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium">Notes</label>
              <textarea
                name="notes"
                rows={3}
                maxLength={1000}
                className="w-full rounded-lg border border-slate-300 p-2.5"
                placeholder="Optional customer notes"
              />
            </div>

            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 font-medium text-white transition hover:bg-teal-800 sm:col-span-2"
            >
              <UserPlus size={18} />
              Register Customer
            </button>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold text-slate-900">Customer Directory</h2>
          <p className="mt-1 text-sm text-slate-500">
            Search and review registered customer records.
          </p>

          <form
            method="GET"
            className="mt-4 grid gap-3 sm:grid-cols-[1fr_190px_auto]"
          >
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                name="q"
                defaultValue={query}
                placeholder="Search name, phone or email..."
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3 text-sm"
              />
            </div>

            <select
              name="status"
              defaultValue={status}
              className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="all">All customers</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>

            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              Search
            </button>
          </form>
        </div>

        {customers.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No customers found. Try changing your search or filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Contact</th>
                  <th className="px-5 py-3">Sales</th>
                  <th className="px-5 py-3">Registered</th>
                  <th className="px-5 py-3">Status</th>
                  {canManage && (
                    <th className="px-5 py-3">Actions</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {customers.map((customer) => (
                  <tr key={customer.id} className="align-top hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-900">
                      <Link
                        href={`/customers/${customer.id}`}
                        className="text-teal-700 hover:text-teal-900 hover:underline"
                      >
                        {customer.name}
                      </Link>
                      <p className="mt-1 text-xs font-normal">
                        <Link
                          href={`/customers/${customer.id}`}
                          className="text-blue-600 hover:text-blue-800"
                        >
                          View Profile
                        </Link>
                      </p>
                      {customer.address && (
                        <p className="mt-1 max-w-xs text-xs font-normal text-slate-500">
                          {customer.address}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {customer.phone || "No phone"}
                      {customer.email && (
                        <p className="mt-1 text-xs text-slate-500">
                          {customer.email}
                        </p>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      {customer._count.sales}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {customer.createdAt.toLocaleDateString()}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          customer.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {customer.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    {canManage && (
                      <td className="min-w-56 space-y-3 px-5 py-4">
                        <details>
                          <summary className="cursor-pointer text-sm font-medium text-teal-700 hover:text-teal-900">
                            Edit customer
                          </summary>

                          <form
                            action={updateCustomer}
                            className="mt-3 min-w-64 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
                          >
                            <input
                              type="hidden"
                              name="customerId"
                              value={customer.id}
                            />

                            <input
                              name="name"
                              required
                              minLength={2}
                              maxLength={120}
                              defaultValue={customer.name}
                              aria-label="Customer name"
                              className="w-full rounded border border-slate-300 p-2"
                            />

                            <input
                              name="phone"
                              maxLength={30}
                              defaultValue={customer.phone || ""}
                              aria-label="Phone number"
                              placeholder="Phone"
                              className="w-full rounded border border-slate-300 p-2"
                            />

                            <input
                              name="email"
                              type="email"
                              defaultValue={customer.email || ""}
                              aria-label="Email"
                              placeholder="Email"
                              className="w-full rounded border border-slate-300 p-2"
                            />

                            <input
                              name="address"
                              maxLength={300}
                              defaultValue={customer.address || ""}
                              aria-label="Address"
                              placeholder="Address"
                              className="w-full rounded border border-slate-300 p-2"
                            />

                            <textarea
                              name="notes"
                              rows={2}
                              maxLength={1000}
                              defaultValue={customer.notes || ""}
                              aria-label="Notes"
                              placeholder="Notes"
                              className="w-full rounded border border-slate-300 p-2"
                            />

                            <button
                              type="submit"
                              className="w-full rounded bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800"
                            >
                              Save Changes
                            </button>
                          </form>
                        </details>

                        <form action={toggleCustomerStatus}>
                          <input
                            type="hidden"
                            name="customerId"
                            value={customer.id}
                          />
                          <button
                            type="submit"
                            className={`text-sm font-medium ${
                              customer.isActive
                                ? "text-red-600 hover:text-red-800"
                                : "text-emerald-700 hover:text-emerald-900"
                            }`}
                          >
                            {customer.isActive
                              ? "Deactivate"
                              : "Activate"}
                          </button>
                        </form>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Showing {customers.length} customer records.
        </div>
      </section>
    </div>
  );
}