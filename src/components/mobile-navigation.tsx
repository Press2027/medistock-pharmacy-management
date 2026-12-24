"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Sidebar from "@/components/sidebar";

type UserRole = "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER";

type MobileNavigationProps = {
  role: UserRole;
};

export default function MobileNavigation({
  role,
}: MobileNavigationProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-navigation-drawer"
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50"
      >
        <Menu size={22} />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-slate-950/50"
          />

          <div
            id="mobile-navigation-drawer"
            className="mobile-navigation-drawer fixed inset-y-0 left-0 z-50 w-64 max-w-[85vw] bg-white shadow-xl"
            onClick={(event) => {
              const target = event.target;

              if (
                target instanceof HTMLElement &&
                target.closest("a")
              ) {
                setOpen(false);
              }
            }}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white p-2">
              <span className="px-3 text-sm font-semibold text-slate-600">
                Navigation
              </span>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X size={22} />
              </button>
            </div>

            <div className="mobile-navigation-scroll">
              <Sidebar role={role} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}