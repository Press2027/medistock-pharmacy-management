
import Sidebar from "@/components/sidebar";
import { requireSession } from "@/lib/auth";
import { logoutAction } from "./actions";
import { LogOut, UserCircle } from "lucide-react";
export const instant = false;
export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireSession();

  return (
    <div className="dashboard-shell flex min-h-screen bg-slate-100">
      <div className="dashboard-sidebar">
        <Sidebar role={user.role} />
      </div>

      <main className="dashboard-main min-w-0 flex-1">
        <header className="dashboard-header flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-3">
          <h2 className="font-semibold text-slate-800">
            Pharmacy Management
          </h2>

          <div className="flex items-center gap-4">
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

            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600"
              >
                <LogOut size={16} />
                Logout
              </button>
            </form>
          </div>
        </header>

        <div className="dashboard-content p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
