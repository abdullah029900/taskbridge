import { Avatar } from "@/components/ui/avatar";
import { relativeTime } from "@/lib/utils";
import { TASK_STATUS_LABEL } from "@/lib/constants";

/**
 * Self-contained activity feed renderer (project + task detail pages).
 * Renders activity_logs rows joined with the acting user.
 */

export interface ActivityFeedEntry {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  entity_label: string;
  metadata: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_color: string | null;
}

interface Phrase {
  /** Sentence body that follows the actor name. `label` slots the entity in. */
  text: (label: string, meta: Record<string, unknown>) => string;
}

const LABEL = (label: string) => (label ? `“${label}”` : "an item");

const PHRASES: Record<string, Phrase> = {
  "workspace.created": { text: (l) => `created the workspace ${LABEL(l)}` },
  "workspace.updated": { text: (l) => `updated the workspace ${LABEL(l)}` },
  "member.invited": { text: (l) => `invited ${l || "a new member"}` },
  "member.joined": { text: (l) => `joined the workspace${l ? ` as ${l}` : ""}` },
  "member.removed": { text: (l) => `removed ${l || "a member"} from the workspace` },
  "member.role_changed": {
    text: (l, m) =>
      `changed ${l || "a member"}'s role to ${String(m.to ?? "a new role").replace(/_/g, " ").toLowerCase()}`,
  },
  "project.created": { text: (l) => `created the project ${LABEL(l)}` },
  "project.updated": { text: (l, m) => {
    const parts: string[] = [];
    if (Array.isArray(m.changed) && m.changed.length > 0) {
      parts.push(String(m.changed.filter((c) => c !== "name").join(", ")));
    }
    return `updated the project ${LABEL(l)}${parts.length > 0 ? ` (${parts.join(", ")})` : ""}`;
  } },
  "project.archived": { text: (l) => `archived the project ${LABEL(l)}` },
  "task.created": { text: (l) => `created the task ${LABEL(l)}` },
  "task.updated": { text: (l, m) => {
    const parts = Array.isArray(m.changed) ? (m.changed as string[]) : [];
    return `updated the task ${LABEL(l)}${parts.length > 0 ? ` (${parts.join(", ")})` : ""}`;
  } },
  "task.assigned": {
    text: (l, m) => `assigned the task ${LABEL(l)}${m.assigneeName ? ` to ${String(m.assigneeName)}` : ""}`,
  },
  "task.status_changed": {
    text: (l, m) => {
      const to = typeof m.to === "string" ? (TASK_STATUS_LABEL[m.to as keyof typeof TASK_STATUS_LABEL] ?? m.to) : "";
      return `moved the task ${LABEL(l)}${to ? ` to ${to}` : ""}`;
    },
  },
  "task.deadline_changed": {
    text: (l, m) => (m.to ? `set the deadline of ${LABEL(l)} to ${String(m.to)}` : `removed the deadline of ${LABEL(l)}`),
  },
  "task.deleted": { text: (l) => `deleted the task ${LABEL(l)}` },
  "task.commented": { text: (l) => `commented on the task ${LABEL(l)}` },
  "file.uploaded": { text: (l) => `uploaded a file to ${LABEL(l)}` },
  "file.deleted": { text: (l) => `deleted a file from ${LABEL(l)}` },
  "feedback.submitted": { text: (l) => `submitted peer feedback${l ? ` for ${l}` : ""}` },
};

function parseMetadata(raw: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    return {};
  } catch {
    return {};
  }
}

export function ActivityFeed({
  entries,
  compact = false,
  emptyLabel = "No activity yet.",
}: {
  entries: ActivityFeedEntry[];
  compact?: boolean;
  emptyLabel?: string;
}) {
  if (entries.length === 0) {
    return (
      <p className="px-5 py-6 text-center text-xs text-slate-400">{emptyLabel}</p>
    );
  }
  return (
    <ul className={compact ? "divide-y divide-slate-100" : "divide-y divide-slate-100"}>
      {entries.map((e) => {
        const meta = parseMetadata(e.metadata);
        const phrase = PHRASES[e.action];
        const sentence = phrase
          ? phrase.text(e.entity_label, meta)
          : `${e.action.replace(".", " ")} ${e.entity_label}`.trim();
        const actor = e.actor_name ?? "System";
        return (
          <li key={e.id} className={compact ? "flex gap-2.5 px-4 py-2.5" : "flex gap-3 px-5 py-3"}>
            {e.actor_name ? (
              <Avatar name={e.actor_name} color={e.actor_color ?? "#4f46e5"} size={compact ? "xs" : "sm"} />
            ) : (
              <span
                aria-hidden
                className={
                  compact
                    ? "flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[9px] font-semibold text-slate-400"
                    : "flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-400"
                }
              >
                SYS
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className={compact ? "text-xs leading-5 text-slate-600" : "text-sm leading-6 text-slate-600"}>
                <span className="font-medium text-slate-900">{actor}</span>{" "}
                {sentence}
              </p>
              <p className={compact ? "text-[10px] text-slate-400" : "mt-0.5 text-xs text-slate-400"}>
                {relativeTime(e.created_at)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
