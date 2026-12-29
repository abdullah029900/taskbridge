import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  Building2,
  FolderKanban,
  LayoutDashboard,
  Settings,
  SquareCheckBig,
  Users,
} from "lucide-react";
import { PERMISSIONS, type Permission } from "@/lib/constants";
import type { WorkspaceRole } from "@/types";

/**
 * Primary navigation shared by the desktop sidebar and the mobile slide-over.
 * `permission` is cosmetic filtering only — pages enforce authorization
 * server-side via @/server/authz.
 */

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Sidebar band this item renders in. */
  section: "main" | "bottom";
  /** When set, the item is hidden for roles without this permission. */
  permission?: Permission;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, section: "main" },
  { href: "/projects", label: "Projects", icon: FolderKanban, section: "main" },
  { href: "/tasks", label: "Tasks", icon: SquareCheckBig, section: "main" },
  { href: "/team", label: "Team", icon: Users, section: "main" },
  {
    href: "/analytics",
    label: "Analytics",
    icon: BarChart3,
    section: "main",
    permission: "analytics.view",
  },
  { href: "/workspaces", label: "Workspaces", icon: Building2, section: "bottom" },
  { href: "/notifications", label: "Notifications", icon: Bell, section: "bottom" },
  { href: "/settings", label: "Settings", icon: Settings, section: "bottom" },
];

export const NAV_MAIN = NAV_ITEMS.filter((item) => item.section === "main");
export const NAV_BOTTOM = NAV_ITEMS.filter((item) => item.section === "bottom");

export function isVisibleFor(item: NavItem, role: WorkspaceRole): boolean {
  if (!item.permission) return true;
  return PERMISSIONS[item.permission].includes(role);
}

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Breadcrumb title for the topbar: the deepest nav section matching the path. */
export function crumbFor(pathname: string): string {
  const match = NAV_ITEMS.filter((item) => isNavActive(pathname, item.href)).sort(
    (a, b) => b.href.length - a.href.length
  )[0];
  return match?.label ?? "TaskBridge";
}
