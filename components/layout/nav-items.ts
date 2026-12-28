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
  /** When set, the item is hidden for roles without this permission. */
  permission?: Permission;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/workspaces", label: "Workspaces", icon: Building2 },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: SquareCheckBig },
  { href: "/team", label: "Team", icon: Users },
  { href: "/analytics", label: "Analytics", icon: BarChart3, permission: "analytics.view" },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function isVisibleFor(item: NavItem, role: WorkspaceRole): boolean {
  if (!item.permission) return true;
  return PERMISSIONS[item.permission].includes(role);
}

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
