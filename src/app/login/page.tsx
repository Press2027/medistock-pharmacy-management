import Link from "next/link";
import { redirect } from "next/navigation";
import { Pill, ShieldCheck, LockKeyhole } from "lucide-react";
import { getSession } from "@/lib/auth";
import { loginAction } from "./actions";

export const instant = false;

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    passwordReset?: string;
  }>;
};

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const session = await getSession();

  if (session) {
    redirect("/dashboard");
  }

  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg">
            <Pill size={32} />
          </div>

          <h1 className="text-3xl font-bold text-slate-900">
            MediStock
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Pharmacy Management System
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
          <div className="mb-7">
            <h2 className="text-xl font-bold text-slate-900">
              Welcome Back
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Sign in to access your pharmacy workspace.
            </p>
          </div>

          {params.passwordReset === "1" && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"
            >
              Your password has been changed successfully.
              Please sign in using your new password.
            </div>
          )}

          {params.error && (
            <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              Invalid email or password, or your account is inactive.
              Please try again.
            </div>
          )}

          <form action={loginAction} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Email Address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                placeholder="Enter your email"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Password
              </label>

              <input
                id="password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />

              <div className="mt-2 text-right">
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-teal-700 hover:text-teal-800"
                >
                  Forgot Password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white transition hover:bg-teal-700"
            >
              <LockKeyhole size={18} />
              Sign In
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <ShieldCheck size={16} className="text-teal-600" />
            Secure employee access
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          MediStock Pharmacy Management System
        </p>
      </div>
    </main>
  );
}