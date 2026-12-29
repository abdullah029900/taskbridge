"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bridge, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME, ROLE_LABEL } from "@/lib/constants";
import { useWorkspaceContext } from "@/components/layout/workspace-context";
import {
  NAV_BOTTOM,
  NAV_MAIN,
  isVisibleFor,
  isNavActive,
} from "@/components/layout/nav-items";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";

/**
 * Mobile slide-over navigation (below lg): hamburger trigger opens a full-height
 * panel with the same sections as the desktop sidebar. Escape closes it and the
 * panel resets whenever the route changes.
 */
export function MobileNav() {
  const pathname = usePathname();
  const { user, role, unreadCount } = useWorkspaceContext();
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

  const linkClass = (active: boolean) =>
    cn(
      "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
      active
        ? "bg-primary-container text-on-primary-container"
        : "text-secondary hover:bg-surface-container hover:text-slate-900"
    );

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-secondary transition-colors duration-150 hover:bg-surface-container hover:text-slate-900"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 tb-surface-enter"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 flex w-60 max-w-[85vw] flex-col bg-surface shadow-[var(--shadow-pop)]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border-subtle px-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-on-primary">
                  <Bridge className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span className="text-base font-semibold tracking-[-0.005em] text-slate-900">
                  {APP_NAME}
                </span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setOpen(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-secondary transition-colors duration-150 hover:bg-surface-container hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <div className="border-b border-border-subtle p-3">
              <WorkspaceSwitcher />
            </div>

            <nav
              className="flex flex-1 flex-col gap-1 overflow-y-auto p-3"
              aria-label="Mobile navigation"
            >
              {NAV_MAIN.filter((item) => isVisibleFor(item, role)).map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    <span className="flex-1 truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-col gap-1 border-t border-border-subtle p-3">
              {NAV_BOTTOM.filter((item) => isVisibleFor(item, role)).map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.href === "/notifications" && unreadCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium tabular-nums text-on-primary">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
              <div className="mt-2 flex items-center gap-2.5 border-t border-border-subtle px-1.5 py-0.5 pt-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-on-primary">
                  {user.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p.charAt(0).toUpperCase())
                    .join("")}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-medium text-slate-900">{user.name}</span>
                  <span className="truncate text-xs text-secondary">{ROLE_LABEL[role]}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
