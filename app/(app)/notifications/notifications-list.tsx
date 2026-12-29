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
import { Card } from "@/components/ui/card";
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

/** Icon chip container tones mapped from the real notification type. */
const TYPE_CHIP: Record<NotificationType, string> = {
  TASK_ASSIGNED: "bg-primary-container text-on-primary-container",
  TASK_STATUS_CHANGED: "bg-info-container text-on-info-container",
  TASK_COMMENTED: "bg-info-container text-on-info-container",
  PROJECT_ADDED: "bg-primary-container text-on-primary-container",
  DEADLINE_APPROACHING: "bg-warning-container text-on-warning-container",
  OVERDUE: "bg-error-container text-on-error-container",
  INVITATION: "bg-secondary-container text-on-secondary-container",
  FEEDBACK_RECEIVED: "bg-success-container text-on-success-container",
};

/** "Mark all as read" action, surfaced in the page header. */
export function MarkAllButton() {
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
    <Button variant="secondary" size="sm" onClick={markAll} disabled={pending}>
      <CheckCheck className="h-3.5 w-3.5" aria-hidden />
      {pending ? "Marking…" : "Mark all as read"}
    </Button>
  );
}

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
          TYPE_CHIP[notification.type]
        )}
        aria-hidden
      >
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-sm",
            unread ? "font-medium text-slate-900" : "text-secondary"
          )}
        >
          {notification.title}
        </span>
        {notification.body && (
          <span className="mt-0.5 block truncate text-[13px] text-secondary">
            {notification.body}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2.5">
        <span className="text-[12px] text-slate-400">{relativeTime(notification.created_at)}</span>
        {unread && (
          <span
            className="h-2 w-2 rounded-full bg-primary"
            aria-label="Unread"
            title="Unread"
          />
        )}
      </span>
    </>
  );

  const rowClass =
    "flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors duration-150 hover:bg-canvas/80";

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
 * open. "Mark all as read" lives in the page header (MarkAllButton).
 */
export function NotificationsList({
  unread,
  earlier,
}: {
  unread: AppNotification[];
  earlier: AppNotification[];
}) {
  return (
    <div className="space-y-6">
      {unread.length > 0 && (
        <section aria-label="Unread notifications">
          <h2 className="mb-2 text-[13px] font-medium text-secondary">
            Unread <span className="tabular-nums">({unread.length})</span>
          </h2>
          <Card className="divide-y divide-border-subtle overflow-hidden">
            {unread.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </Card>
        </section>
      )}

      {earlier.length > 0 && (
        <section aria-label="Earlier notifications">
          <h2 className="mb-2 text-[13px] font-medium text-secondary">Earlier</h2>
          <Card className="divide-y divide-border-subtle overflow-hidden">
            {earlier.map((n) => (
              <NotificationRow key={n.id} notification={n} />
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
