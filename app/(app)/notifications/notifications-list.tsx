"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarClock,
  CheckCheck,
  ClipboardList,
  FolderPlus,
  Mail,
  MessageSquare,
  RefreshCw,
  Star,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { markAllReadAction, markReadAction } from "@/app/(app)/notifications/actions";
import { Button } from "@/components/ui/button";
import { cn, relativeTime } from "@/lib/utils";
import type { AppNotification, NotificationType } from "@/types";

const TYPE_ICON: Record<NotificationType, LucideIcon> = {
  TASK_ASSIGNED: ClipboardList,
  TASK_STATUS_CHANGED: RefreshCw,
  TASK_COMMENTED: MessageSquare,
  PROJECT_ADDED: FolderPlus,
  DEADLINE_APPROACHING: CalendarClock,
  OVERDUE: TriangleAlert,
  INVITATION: Mail,
  FEEDBACK_RECEIVED: Star,
};

const TYPE_ICON_CLASS: Record<NotificationType, string> = {
  TASK_ASSIGNED: "bg-brand-50 text-brand-600",
  TASK_STATUS_CHANGED: "bg-brand-50 text-brand-600",
  TASK_COMMENTED: "bg-slate-100 text-slate-500",
  PROJECT_ADDED: "bg-violet-50 text-violet-600",
  DEADLINE_APPROACHING: "bg-amber-50 text-amber-600",
  OVERDUE: "bg-red-50 text-red-600",
  INVITATION: "bg-emerald-50 text-emerald-600",
  FEEDBACK_RECEIVED: "bg-amber-50 text-amber-600",
};

function NotificationRow({ notification }: { notification: AppNotification }) {
  const [, startTransition] = useTransition();
  const Icon = TYPE_ICON[notification.type];
  const unread = !notification.read_at;
  const href = notification.link && notification.link.startsWith("/") ? notification.link : null;

  function open() {
    if (unread) {
      // Fire-and-forget: the row is marked read as the user opens it.
      startTransition(async () => {
        const res = await markReadAction(notification.id);
        if (!res.ok) toast.error(res.error);
      });
    }
  }

  const body = (
    <>
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
          TYPE_ICON_CLASS[notification.type]
        )}
        aria-hidden
      >
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-sm",
            unread ? "font-semibold text-slate-900" : "font-medium text-slate-700"
          )}
        >
          {notification.title}
        </span>
        {notification.body && (
          <span className="mt-0.5 block truncate text-xs text-slate-500">
            {notification.body}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="text-xs text-slate-400">{relativeTime(notification.created_at)}</span>
        {unread && (
          <span
            className="h-2 w-2 rounded-full bg-brand-500"
            aria-label="Unread"
            title="Unread"
          />
        )}
      </span>
    </>
  );

  const rowClass =
    "flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-slate-50";

  if (href) {
    return (
      <Link href={href} onClick={open} className={rowClass}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={open} className={rowClass}>
      {body}
    </button>
  );
}

/**
 * Full notification list: "Unread" and "Earlier" groups, per-row mark-read on
 * open, and a "Mark all as read" header action.
 */
export function NotificationsList({
  unread,
  earlier,
}: {
  unread: AppNotification[];
  earlier: AppNotification[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function markAll() {
    startTransition(async () => {
      const res = await markAllReadAction();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("All notifications marked as read.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {unread.length > 0 && (
        <section aria-label="Unread notifications">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Unread ({unread.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={markAll} disabled={pending}>
              <CheckCheck className="h-3.5 w-3.5" aria-hidden />
              {pending ? "Marking…" : "Mark all as read"}
            </Button>
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
            {unread.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </div>
        </section>
      )}

      {earlier.length > 0 && (
        <section aria-label="Earlier notifications">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Earlier
            </h2>
            {unread.length === 0 && (
              <Button variant="ghost" size="sm" onClick={markAll} disabled={pending}>
                <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                {pending ? "Marking…" : "Mark all as read"}
              </Button>
            )}
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-[var(--shadow-card)]">
            {earlier.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
