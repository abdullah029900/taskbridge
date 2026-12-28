import type { LucideIcon } from "lucide-react";
import {
  FileText,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { relativeTime } from "@/lib/utils";
import type { ActivityItem } from "@/lib/dashboard";

/**
 * Recent workspace activity feed. Each entry reads "Actor <verb phrase>
 * <entity label>" with an icon chosen by action group.
 */

const ACTION_ICONS: Array<{ match: (action: string) => boolean; icon: LucideIcon }> = [
  { match: (a) => a.startsWith("member."), icon: Users },
  { match: (a) => a.startsWith("file."), icon: Paperclip },
  { match: (a) => a.includes("feedback"), icon: Star },
  { match: (a) => a.includes("created"), icon: Plus },
  { match: (a) => a.includes("updated"), icon: Pencil },
  { match: (a) => a.includes("status"), icon: RefreshCw },
  { match: (a) => a.includes("assigned"), icon: UserPlus },
  { match: (a) => a.includes("commented"), icon: MessageSquare },
  { match: (a) => a.includes("deleted"), icon: Trash2 },
];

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

function activityIcon(action: string): LucideIcon {
  return ACTION_ICONS.find((entry) => entry.match(action))?.icon ?? FileText;
}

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
      />
      <CardBody className="max-h-96 overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No activity yet. Actions your team takes will show up here.
          </p>
        ) : (
          <ul className="space-y-4">
            {items.map((entry) => {
              const Icon = activityIcon(entry.action);
              return (
                <li key={entry.id} className="flex items-start gap-3">
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"
                    style={
                      entry.actorColor
                        ? {
                            backgroundColor: `${entry.actorColor}1a`,
                            color: entry.actorColor,
                          }
                        : undefined
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug text-slate-600">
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
                    <p className="mt-0.5 text-xs text-slate-400">
                      {relativeTime(entry.createdAt)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
