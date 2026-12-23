import Link from "next/link";
import { connection } from "next/server";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { resetPasswordAction } from "./actions";

export const instant = false;

type ResetPasswordPageProps = {
  searchParams: Promise<{
    token?: string;
    error?: string;
  }>;
};

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  await connection();

  const params = await searchParams;
  const token = params.token ?? "";
  const hasToken = token.length >= 20 && token.length <= 200;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg">
            <LockKeyhole size={30} />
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
              Create a New Password
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Choose a strong password for your employee account.
            </p>
          </div>

          {params.error === "1" && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              This password reset link is invalid, expired, or has already
              been used. Please request a new reset link.
            </div>
          )}

          {!hasToken ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              A valid password reset link is required. Please request a new
              link before continuing.
            </div>
          ) : (
            <form action={resetPasswordAction} className="space-y-5">
              <input
                type="hidden"
                name="token"
                value={token}
              />

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  New Password
                </label>

                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Enter your new password"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Use at least 12 characters.
                </p>
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Confirm New Password
                </label>

                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="Enter your new password again"
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white transition hover:bg-teal-700"
              >
                <LockKeyhole size={18} />
                Change Password
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <ShieldCheck size={16} className="text-teal-600" />
            Secure password reset
          </div>

          <div className="mt-5 text-center">
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-teal-700 hover:text-teal-800"
            >
              Request another reset link
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          MediStock Pharmacy Management System
        </p>
      </div>
    </main>
  );
}