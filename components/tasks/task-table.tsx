"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { AvatarWithName } from "@/components/ui/avatar";
import {
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import { cn, DUE_STATE_CLASS, dueState, fmtDate } from "@/lib/utils";
import type { TaskPriority, TaskStatus, TaskWithPeople } from "@/types";

/** Priority chip tones: High/Urgent = danger, Medium = warning, Low = neutral. */
const TASK_PRIORITY_TONE: Record<TaskPriority, BadgeTone> = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "danger",
  URGENT: "danger",
};

/** Container-chip tones for the task status badge (Stitch spec). */
const TASK_STATUS_TONE: Record<TaskStatus, BadgeTone> = {
  BACKLOG: "neutral",
  TODO: "neutral",
  IN_PROGRESS: "info",
  IN_REVIEW: "warning",
  COMPLETED: "success",
};

/**
 * Paginated task table (list view + project detail). Rows navigate to the
 * task detail page; the title is a real link for keyboard users.
 */
export function TaskTable({
  tasks,
  hideProjectColumn = false,
}: {
  tasks: TaskWithPeople[];
  hideProjectColumn?: boolean;
}) {
  const router = useRouter();

  return (
    <Table>
      <THead>
        <TH>Task</TH>
        {!hideProjectColumn && <TH>Project</TH>}
        <TH>Assignee</TH>
        <TH>Priority</TH>
        <TH>Status</TH>
        <TH className="text-right">Due</TH>
      </THead>
      <TBody>
        {tasks.length === 0 && (
          <tr>
            <td
              colSpan={hideProjectColumn ? 5 : 6}
              className="px-4 py-8 text-center text-sm text-slate-400"
            >
              No tasks to show.
            </td>
          </tr>
        )}
        {tasks.map((t) => (
          <TR key={t.id} onClick={() => router.push(`/tasks/${t.id}`)}>
            <TD className="max-w-[320px]">
              <span
                className="font-mono text-xs text-slate-400"
                title={t.id}
                aria-label={`Task id ${t.id}`}
              >
                #{t.id.slice(0, 8)}
              </span>
              <Link
                href={`/tasks/${t.id}`}
                className="mt-0.5 block line-clamp-1 text-sm font-medium text-slate-900 transition-colors hover:text-primary"
                onClick={(e) => e.stopPropagation()}
              >
                {t.title}
              </Link>
            </TD>
            {!hideProjectColumn && (
              <TD className="max-w-[180px]">
                <span className="line-clamp-1 text-[13px] text-secondary">
                  {t.project_name}
                </span>
              </TD>
            )}
            <TD>
              {t.assignee_name ? (
                <AvatarWithName
                  name={t.assignee_name}
                  color={t.assignee_color ?? undefined}
                />
              ) : (
                <span className="text-[13px] text-slate-400">Unassigned</span>
              )}
            </TD>
            <TD>
              <Badge tone={TASK_PRIORITY_TONE[t.priority]}>
                {TASK_PRIORITY_LABEL[t.priority]}
              </Badge>
            </TD>
            <TD>
              <Badge tone={TASK_STATUS_TONE[t.status]}>
                {TASK_STATUS_LABEL[t.status]}
              </Badge>
            </TD>
            <TD className="text-right">
              <span
                className={cn(
                  "whitespace-nowrap text-[13px] tabular-nums",
                  DUE_STATE_CLASS[dueState(t.due_date, new Date())]
                )}
              >
                {fmtDate(t.due_date)}
              </span>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
