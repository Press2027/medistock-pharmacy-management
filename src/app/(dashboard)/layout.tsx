
import Sidebar from "@/components/sidebar";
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
    <div className="dashboard-shell flex min-h-screen bg-slate-100" data-theme={settings?.theme ?? "SLATE"}>
      <div className="dashboard-sidebar">
        <Sidebar role={user.role} />
      </div>

      <main className="dashboard-main min-w-0 flex-1">
        <header className="dashboard-header flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
          <h2 className="font-semibold text-slate-800">
            Pharmacy Management
          </h2>

          <div className="flex items-center gap-4">
            <OfflineStatus userId={user.userId} name={user.name} role={user.role} />
            <div className="flex items-center gap-2">
              <UserCircle size={22} className="text-teal-600" />

              <div>
                <p className="text-sm font-semibold text-slate-800">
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

        <div className="dashboard-content p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
