"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bridge } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";
import { useWorkspaceContext } from "@/components/layout/workspace-context";
import { RoleBadge } from "@/components/layout/role-badge";
import { NAV_ITEMS, isNavActive, isVisibleFor } from "@/components/layout/nav-items";

/**
 * Fixed desktop sidebar (hidden below lg). Active state is derived from the
 * pathname; the Analytics entry is hidden for roles without analytics.view.
 */
export function Sidebar() {
  const pathname = usePathname();
  const { workspace, role, unreadCount } = useWorkspaceContext();

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r border-slate-200 bg-white lg:flex"
      aria-label="Primary navigation"
    >
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-slate-100 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">
          <Bridge className="h-4.5 w-4.5 text-white" aria-hidden />
        </div>
        <span className="text-sm font-semibold tracking-tight text-slate-900">{APP_NAME}</span>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.filter((item) => isVisibleFor(item, role)).map((item) => {
          const active = isNavActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <Icon
                className={cn("h-4.5 w-4.5 shrink-0", active ? "text-brand-600" : "text-slate-400")}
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
          <p className="mt-1 truncate text-sm font-semibold text-slate-800" title={workspace.name}>
            {workspace.name}
          </p>
          <div className="mt-1.5">
            <RoleBadge role={role} />
          </div>
        </div>
      </div>
    </aside>
  );
}
