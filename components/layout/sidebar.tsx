"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bridge, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn, initials } from "@/lib/utils";
import { APP_NAME, ROLE_LABEL } from "@/lib/constants";
import { useWorkspaceContext } from "@/components/layout/workspace-context";
import {
  NAV_BOTTOM,
  NAV_MAIN,
  isVisibleFor,
  isNavActive,
  type NavItem,
} from "@/components/layout/nav-items";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";

/**
 * Fixed desktop sidebar (240px expanded / 64px collapsed). Sections: brand,
 * workspace switcher, primary navigation, and a bottom band with utility
 * links plus the current profile row.
 */
export function Sidebar({
  collapsed,
  onToggleCollapse,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
}) {
  const pathname = usePathname();
  const { user, role } = useWorkspaceContext();

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border-subtle bg-surface transition-[width] duration-200 ease-out lg:flex",
        collapsed ? "w-16" : "w-60"
      )}
      aria-label="Primary navigation"
    >
      {/* Brand header */}
      <div
        className={cn(
          "flex h-14 shrink-0 items-center justify-between border-b border-border-subtle",
          collapsed ? "px-2" : "px-4"
        )}
      >
        <Link
          href="/dashboard"
          className="flex min-w-0 items-center gap-2.5"
          title={collapsed ? APP_NAME : undefined}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
            <Bridge className="h-4.5 w-4.5" aria-hidden />
          </span>
          <span
            className={cn(
              "truncate text-base font-semibold tracking-[-0.005em] text-slate-900",
              collapsed && "hidden"
            )}
          >
            {APP_NAME}
          </span>
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden h-7 w-7 items-center justify-center rounded-md text-secondary transition-colors duration-150 hover:bg-surface-container hover:text-slate-900 lg:inline-flex"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>

      {/* Workspace switcher */}
      <div className={cn("border-b border-border-subtle", collapsed ? "p-2" : "p-3")}>
        <WorkspaceSwitcher collapsed={collapsed} />
      </div>

      {/* Primary navigation */}
      <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {NAV_MAIN.filter((item) => isVisibleFor(item, role)).map((item) => (
          <SidebarLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
        ))}
      </nav>

      {/* Bottom band: utility links + profile */}
      <div className="flex flex-col gap-1 border-t border-border-subtle p-3">
        {NAV_BOTTOM.filter((item) => isVisibleFor(item, role)).map((item) => (
          <SidebarLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
        ))}
        <div
          className={cn(
            "mt-2 flex items-center gap-2.5 border-t border-border-subtle pt-3",
            collapsed ? "justify-center px-0" : "px-1.5 py-0.5"
          )}
        >
          <span
            title={collapsed ? `${user.name} — ${ROLE_LABEL[role]}` : undefined}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-on-primary"
            aria-hidden
          >
            {initials(user.name)}
          </span>
          {!collapsed && (
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-medium text-slate-900">{user.name}</span>
              <span className="truncate text-xs text-secondary">{ROLE_LABEL[role]}</span>
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

function SidebarLink({
  item,
  pathname,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
}) {
  const active = isNavActive(pathname, item.href);
  const Icon = item.icon;
  const { unreadCount } = useWorkspaceContext();

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150",
        collapsed && "justify-center px-2",
        active
          ? "bg-primary-container text-on-primary-container"
          : "text-secondary hover:bg-surface-container hover:text-slate-900"
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <span className={cn("flex-1 truncate", collapsed && "hidden")}>{item.label}</span>
      {item.href === "/notifications" && unreadCount > 0 && (
        collapsed ? (
          <span
            aria-hidden
            className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-error"
          />
        ) : (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium tabular-nums text-on-primary">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )
      )}
    </Link>
  );
}

