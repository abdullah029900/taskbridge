import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { relativeTime } from "@/lib/utils";
import type { ActivityItem } from "@/lib/dashboard";

/**
 * Recent workspace activity feed. Each entry reads "Actor <verb phrase>
 * <entity label>" with the actor's avatar. There is no dedicated activity
 * route, so the header action is a static label rather than a link.
 */

const ACTION_PHRASES: Record<string, string> = {
  "workspace.created": "created workspace",
  "workspace.updated": "updated workspace",
  "member.invited": "invited",
  "member.joined": "joined workspace",
  "member.removed": "removed",
  "member.role_changed": "changed the role of",
  "project.created": "created project",
  "project.updated": "updated project",
  "project.archived": "archived project",
  "task.created": "created task",
  "task.updated": "updated task",
  "task.assigned": "assigned task",
  "task.status_changed": "changed the status of task",
  "task.deadline_changed": "changed the deadline of task",
  "task.deleted": "deleted task",
  "task.commented": "commented on task",
  "file.uploaded": "uploaded file",
  "file.deleted": "deleted file",
  "feedback.submitted": "submitted feedback on",
};

/** Human phrase for an action; unknown future actions fall back to verb + entity type. */
function activityPhrase(action: string, entityType: string): string {
  const known = ACTION_PHRASES[action];
  if (known) return known;
  const verb = action.split(".").pop() ?? action;
  return `${verb} ${entityType}`.trim();
}

export function RecentActivity({ items }: { items: ActivityItem[] }) {
  return (
    <Card className="h-full">
      <CardHeader
        title="Recent activity"
        subtitle="Latest changes in this workspace"
        actions={<span className="text-[13px] font-medium text-primary">All activity</span>}
      />
      <CardBody className="max-h-96 overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No activity yet. Actions your team takes will show up here.
          </p>
        ) : (
          <ul className="space-y-4">
            {items.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2.5">
                <Avatar
                  name={entry.actorName ?? "Someone"}
                  color={entry.actorColor ?? undefined}
                  size="xs"
                  className="mt-0.5"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-5 text-secondary">
                    <span className="font-medium text-slate-900">
                      {entry.actorName ?? "Someone"}
                    </span>{" "}
                    {activityPhrase(entry.action, entry.entityType)}
                    {entry.entityLabel && (
                      <>
                        {" "}
                        <span className="font-medium text-slate-800">
                          {entry.entityLabel}
                        </span>
                      </>
                    )}
                  </p>
                  <p className="mt-0.5 text-[12px] tabular-nums text-slate-400">
                    {relativeTime(entry.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
