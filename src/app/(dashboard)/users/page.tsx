import { requireRole } from "@/lib/auth";
import {
  Users,
  UserPlus,
  ShieldCheck,
  UserCheck,
  UserX,
  Pencil,
  Save,
  Power,
} from "lucide-react";

import { prisma } from "@/lib/prisma";
import {
  createEmployee,
  updateEmployee,
  toggleEmployeeStatus,
} from "./actions";

export const instant = false;

const roles = [
  { value: "ADMIN", label: "Administrator" },
  { value: "MANAGER", label: "Manager" },
  { value: "CASHIER", label: "Cashier" },
  { value: "VIEWER", label: "Viewer (Temporary)" },
] as const;

const roleLabels: Record<string, string> = {
  ADMIN: "Administrator",
  MANAGER: "Manager",
  CASHIER: "Cashier",
  VIEWER: "Viewer (Temporary)",
};type UsersPageProps = {
  searchParams: Promise<{
    created?: string;
    updated?: string;
    statusUpdated?: string;
  }>;
};

export default async function UsersPage({
  searchParams,
}: UsersPageProps) {
  await requireRole(["ADMIN"]);

  const params = await searchParams;

  const employees = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
  });

  const totalEmployees = employees.length;
  const activeEmployees = employees.filter((employee) => employee.isActive).length;
  const inactiveEmployees = totalEmployees - activeEmployees;
  const administrators = employees.filter(
    (employee) => employee.role === "ADMIN"
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Employee Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Register employees, manage roles, and control account status.
        </p>
      </div>

      {params.created && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          Employee registered successfully.
        </div>
      )}

      {params.updated && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          Employee details updated successfully.
        </div>
      )}

      {params.statusUpdated && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          Employee account status updated successfully.
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Total Employees</p>
            <Users className="text-blue-600" size={22} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {totalEmployees}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Active Employees</p>
            <UserCheck className="text-green-600" size={22} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {activeEmployees}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Inactive Employees</p>
            <UserX className="text-red-600" size={22} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {inactiveEmployees}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Administrators</p>
            <ShieldCheck className="text-purple-600" size={22} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {administrators}
          </p>
        </div>
      </div>

      {/* Register Employee */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-teal-100 p-2 text-teal-700">
            <UserPlus size={21} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">
              Register New Employee
            </h2>
            <p className="text-sm text-slate-500">
              Create an employee account and assign a role.
            </p>
          </div>
        </div>

        <form action={createEmployee} className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              name="name"
              required
              minLength={2}
              placeholder="Enter employee name"
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              name="email"
              type="email"
              required
              placeholder="employee@example.com"
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              name="password"
              type="password"
              required
              minLength={12}
              placeholder="Minimum 12 characters"
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Employee Role
            </label>
            <select
              name="role"
              required
              defaultValue="CASHIER"
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            >
              {roles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <UserPlus size={17} />
              Register Employee
            </button>
          </div>
        </form>
      </section>

      {/* Employee List */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="font-semibold text-slate-900">
            Registered Employees
          </h2>
          <p className="text-sm text-slate-500">
            Edit employee details or change account status.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Date Registered</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {employees.map((employee) => (
                <tr key={employee.id} className="align-top hover:bg-slate-50">
                  <td className="px-4 py-4 font-medium text-slate-900">
                    {employee.name}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {employee.email}
                  </td>

                  <td className="px-4 py-4">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                      {roleLabels[employee.role] ?? employee.role}
                    </span>
                  </td>

                  <td className="px-4 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        employee.isActive
                          ? "bg-green-50 text-green-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {employee.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {employee.createdAt.toLocaleDateString()}
                  </td>

                  <td className="space-y-3 px-4 py-4">
                    <details className="group">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">
                        <Pencil size={14} />
                        Edit
                      </summary>

                      <form
                        action={updateEmployee}
                        className="mt-3 min-w-64 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                      >
                        <input
                          type="hidden"
                          name="id"
                          value={employee.id}
                        />

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            Full Name
                          </label>
                          <input
                            name="name"
                            required
                            minLength={2}
                            defaultValue={employee.name}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            Email
                          </label>
                          <input
                            name="email"
                            type="email"
                            required
                            defaultValue={employee.email}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            Role
                          </label>
                          <select
                            name="role"
                            defaultValue={employee.role}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            {roles.map((role) => (
                              <option key={role.value} value={role.value}>
                                {role.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <Save size={14} />
                          Save Changes
                        </button>
                      </form>
                    </details>

                    <form action={toggleEmployeeStatus}>
                      <input
                        type="hidden"
                        name="id"
                        value={employee.id}
                      />

                      <button
                        type="submit"
                        className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                          employee.isActive
                            ? "bg-red-50 text-red-700 hover:bg-red-100"
                            : "bg-green-50 text-green-700 hover:bg-green-100"
                        }`}
                      >
                        <Power size={14} />
                        {employee.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}

              {employees.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No employees have been registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
