"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { useWorkspaceContext } from "@/components/layout/workspace-context";

/** Bell icon linking to /notifications with the live unread badge. */
export function NotificationBell() {
  const { unreadCount } = useWorkspaceContext();

  return (
    <Link
      href="/notifications"
      aria-label={
        unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"
      }
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
    >
      <Bell className="h-4.5 w-4.5" aria-hidden />
      {unreadCount > 0 && (
        <span
          aria-hidden
          className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white"
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
