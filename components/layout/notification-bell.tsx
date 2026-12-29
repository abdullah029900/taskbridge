"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useWorkspaceContext } from "@/components/layout/workspace-context";

/** Bell icon linking to /notifications with a dot badge when unread items exist. */
export function NotificationBell() {
  const { unreadCount } = useWorkspaceContext();

  return (
    <Link
      href="/notifications"
      aria-label={
        unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
      }
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-secondary transition-colors duration-150 hover:bg-surface-container hover:text-slate-900"
    >
      <Bell className="h-5 w-5" aria-hidden />
      {unreadCount > 0 && (
        <span
          aria-hidden
          className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-error"
        />
      )}
    </Link>
  );
}
