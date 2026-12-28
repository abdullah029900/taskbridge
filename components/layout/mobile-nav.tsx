"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bridge, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";
import { useWorkspaceContext } from "@/components/layout/workspace-context";
import { RoleBadge } from "@/components/layout/role-badge";
import { NAV_ITEMS, isNavActive, isVisibleFor } from "@/components/layout/nav-items";

/**
 * Mobile slide-over navigation: hamburger trigger (visible below lg) opens a
 * full-height panel with backdrop, close button and Escape-to-close.
 * Same items as the desktop sidebar.
 */
export function MobileNav() {
  const pathname = usePathname();
  const { workspace, role, unreadCount } = useWorkspaceContext();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Close the panel whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col bg-white shadow-[var(--shadow-pop)]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">
                  <Bridge className="h-4.5 w-4.5 text-white" aria-hidden />
                </div>
                <span className="text-sm font-semibold tracking-tight text-slate-900">
                  {APP_NAME}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Mobile navigation">
              {NAV_ITEMS.filter((item) => isVisibleFor(item, role)).map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4.5 w-4.5 shrink-0",
                        active ? "text-brand-600" : "text-slate-400"
                      )}
                      aria-hidden
                    />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/notifications" && unreadCount > 0 && (
                      <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="shrink-0 border-t border-slate-100 p-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Active workspace
                </p>
                <p
                  className="mt-1 truncate text-sm font-semibold text-slate-800"
                  title={workspace.name}
                >
                  {workspace.name}
                </p>
                <div className="mt-1.5">
                  <RoleBadge role={role} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
