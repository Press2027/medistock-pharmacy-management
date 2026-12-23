import Link from "next/link";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { requestPasswordResetAction } from "./actions";

export const instant = false;

type ForgotPasswordPageProps = {
  searchParams: Promise<{
    sent?: string;
  }>;
};

export default async function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg">
            <Mail size={30} />
          </div>

          <h1 className="text-3xl font-bold text-slate-900">
            MediStock
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Pharmacy Management System
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
          <h2 className="text-xl font-bold text-slate-900">
            Forgot your password?
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Enter your employee email address. If an active account
            matches it, we will send you a password reset link.
          </p>

          {params.sent === "1" && (
            <div
              role="status"
              className="mt-5 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm leading-6 text-teal-800"
            >
              If an active account matches that email address, a
              password reset link will be sent. Please check your
              inbox and spam folder.
            </div>
          )}

          <form
            action={requestPasswordResetAction}
            className="mt-6 space-y-5"
          >
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Employee Email Address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="Enter your registered email"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-3 font-semibold text-white transition hover:bg-teal-700"
            >
              <Mail size={18} />
              Send Reset Link
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <ShieldCheck size={16} className="text-teal-600" />
            Secure password recovery
          </div>

          <Link
            href="/login"
            className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          MediStock Pharmacy Management System
        </p>
      </div>
    </main>
  );
}