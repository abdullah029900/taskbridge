import type { Metadata } from "next";
import { Bell } from "lucide-react";
import { requireUser } from "@/server/session";
import { getDb } from "@/server/db";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  MarkAllButton,
  NotificationsList,
} from "@/app/(app)/notifications/notifications-list";
import type { AppNotification } from "@/types";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser();

  const rows = getDb()
    .prepare(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`
    )
    .all(user.id) as AppNotification[];

  const unread = rows.filter((n) => !n.read_at);
  const earlier = rows.filter((n) => n.read_at);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Assignments, status changes, comments, deadlines and invitations across your workspaces."
        actions={rows.length > 0 ? <MarkAllButton /> : null}
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You are all caught up"
          description="Notifications about your tasks, deadlines and team activity will appear here."
        />
      ) : (
        <NotificationsList unread={unread} earlier={earlier} />
      )}
    </div>
  );
}
