"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquare, Paperclip } from "lucide-react";
import {
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AvatarWithName } from "@/components/ui/avatar";
import {
  TASK_PRIORITY_CLASS,
  TASK_PRIORITY_LABEL,
  TASK_STATUS_CLASS,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import { cn, DUE_STATE_CLASS, dueState, fmtDate, fmtHours } from "@/lib/utils";
import type { TaskWithPeople } from "@/types";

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
        <TH>Status</TH>
        <TH>Priority</TH>
        <TH>Due date</TH>
        <TH>Est. / Act.</TH>
        <TH className="text-right">Activity</TH>
      </THead>
      <TBody>
        {tasks.length === 0 && (
          <tr>
            <td
              colSpan={hideProjectColumn ? 7 : 8}
              className="px-4 py-8 text-center text-sm text-slate-400"
            >
              No tasks to show.
            </td>
          </tr>
        )}
        {tasks.map((t) => (
          <TR key={t.id} onClick={() => router.push(`/tasks/${t.id}`)}>
            <TD className="max-w-[320px]">
              <Link
                href={`/tasks/${t.id}`}
                className="line-clamp-1 text-sm font-medium text-slate-900 transition-colors hover:text-brand-700"
                onClick={(e) => e.stopPropagation()}
              >
                {t.title}
              </Link>
              {t.description && (
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                  {t.description}
                </p>
              )}
            </TD>
            {!hideProjectColumn && (
              <TD className="max-w-[180px]">
                <span className="line-clamp-1 text-xs text-slate-500">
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
                <span className="text-xs text-slate-400">Unassigned</span>
              )}
            </TD>
            <TD>
              <Badge className={TASK_STATUS_CLASS[t.status]}>
                {TASK_STATUS_LABEL[t.status]}
              </Badge>
            </TD>
            <TD>
              <Badge className={TASK_PRIORITY_CLASS[t.priority]}>
                {TASK_PRIORITY_LABEL[t.priority]}
              </Badge>
            </TD>
            <TD>
              <span
                className={cn(
                  "text-xs",
                  DUE_STATE_CLASS[dueState(t.due_date, new Date())]
                )}
              >
                {fmtDate(t.due_date)}
              </span>
            </TD>
            <TD className="whitespace-nowrap text-xs text-slate-500">
              {fmtHours(t.estimated_hours)} / {fmtHours(t.actual_hours)}
            </TD>
            <TD className="text-right">
              <span className="inline-flex items-center gap-2.5 text-xs text-slate-400">
                {t.comment_count > 0 && (
                  <span className="inline-flex items-center gap-1" title={`${t.comment_count} comments`}>
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                    {t.comment_count}
                  </span>
                )}
                {t.attachment_count > 0 && (
                  <span className="inline-flex items-center gap-1" title={`${t.attachment_count} attachments`}>
                    <Paperclip className="h-3.5 w-3.5" aria-hidden />
                    {t.attachment_count}
                  </span>
                )}
                {t.comment_count === 0 && t.attachment_count === 0 && "—"}
              </span>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
