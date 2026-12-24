import Sidebar from "@/components/sidebar";
import MobileNavigation from "@/components/mobile-navigation";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logoutAction } from "./actions";
import { UserCircle } from "lucide-react";
import LogoutForm from "@/components/logout-form";
import OfflineStatus from "@/components/offline-status";

export const instant = false;

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireSession();

  const settings = await prisma.pharmacySettings.findUnique({
    where: { id: "default" },
    select: { theme: true },
  });

  return (
    <div
      className="dashboard-shell flex min-h-screen w-full min-w-0 bg-slate-100"
      data-theme={settings?.theme ?? "SLATE"}
    >
      {/* Desktop sidebar */}
      <div className="dashboard-sidebar hidden shrink-0 md:block">
        <Sidebar role={user.role} />
      </div>

      <main className="dashboard-main min-w-0 flex-1">
        <header className="dashboard-header flex min-w-0 flex-col gap-3 border-b border-slate-200 bg-white px-3 py-3 sm:px-6 sm:py-4">
          {/* Mobile menu and page identity */}
          <div className="flex w-full min-w-0 items-center justify-between gap-3 sm:w-auto">
            <div className="flex min-w-0 items-center gap-3">
              <MobileNavigation role={user.role} />

              <h2 className="truncate text-base font-semibold text-slate-800 sm:text-lg">
                Pharmacy Management
              </h2>
            </div>
          </div>

          {/* Status, employee identity and logout */}
          <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div className="w-full min-w-0 sm:w-auto">
              <OfflineStatus
                userId={user.userId}
                name={user.name}
                role={user.role}
              />
            </div>

            <div className="flex min-w-0 items-center gap-2">
              <UserCircle
                size={22}
                className="shrink-0 text-teal-600"
              />

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {user.name}
                </p>
                <p className="text-xs text-slate-500">
                  {user.role.replaceAll("_", " ")}
                </p>
              </div>
            </div>

            <LogoutForm action={logoutAction} />
          </div>
        </header>

        <div className="dashboard-content min-w-0 p-3 sm:p-6">
          {children}
        </div>
      </main>
    </div>
  );
}