
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Pill,
  Boxes,
  PackagePlus,
  Truck,
  ShoppingCart,
  ShoppingBasket,
  Receipt,
  Wallet,
  BarChart3,
  Users,
  Settings,
  ClipboardList,
  AlertTriangle,
} from "lucide-react";

type UserRole =
  | "ADMIN"
  | "MANAGER"
  | "CASHIER"
  | "VIEWER";

type SidebarProps = {
  role: UserRole;
};

const navigation = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    roles: ["ADMIN", "MANAGER", "CASHIER", "VIEWER"],
  },
  {
    name: "Medicines",
    href: "/medicines",
    icon: Pill,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "Inventory",
    href: "/inventory",
    icon: Boxes,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "Low-Stock Alerts",
    href: "/low-stock",
    icon: AlertTriangle,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "Batches",
    href: "/batches",
    icon: PackagePlus,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "Customers",
    href: "/customers",
    icon: Users,
    roles: ["ADMIN", "MANAGER", "CASHIER", "VIEWER"],
  },
  {
    name: "Suppliers",
    href: "/suppliers",
    icon: Truck,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "Purchases",
    href: "/purchases",
    icon: ShoppingCart,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },

 {
    name: "Expenses",
    href: "/expenses",
    icon: Wallet,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "POS",
    href: "/pos",
    icon: ShoppingBasket,
    roles: ["ADMIN", "MANAGER", "CASHIER"],
  },
  {
    name: "Sales",
    href: "/sales",
    icon: Receipt,
    roles: ["ADMIN", "MANAGER", "CASHIER", "VIEWER"],
  },
  {

    name: "Reports",
    href: "/reports",
    icon: BarChart3,
    roles: ["ADMIN", "MANAGER", "VIEWER"],
  },
  {
    name: "Audit Logs",
    href: "/audit-logs",
    icon: ClipboardList,
    roles: ["ADMIN", "MANAGER"],
  },
  {
    name: "Employees",
    href: "/users",
    icon: Users,
    roles: ["ADMIN"],
  },
];

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();

  const visibleNavigation = navigation.filter((item) =>
    item.roles.includes(role)
  );

  return (
    <aside className="flex min-h-screen w-64 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-6 py-6">
        <h1 className="text-2xl font-bold text-teal-700">
          MediStock
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Pharmacy Management System
        </p>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5">
        <p className="px-3 pb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Main Menu
        </p>

        {visibleNavigation.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
                active
                  ? "bg-teal-50 text-teal-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-teal-700"
              }`}
            >
              <Icon size={19} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      {role === "ADMIN" && (
        <div className="border-t border-slate-200 p-3">
          <Link
            href="/settings"
            className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${
              pathname === "/settings"
                ? "bg-teal-50 text-teal-700"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Settings size={19} />
            Settings
          </Link>
        </div>
      )}
    </aside>
  );
}
