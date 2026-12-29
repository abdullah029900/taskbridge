import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { can, canModifyTask, requireTask, HttpError } from "@/server/authz";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { AvatarWithName } from "@/components/ui/avatar";
import { TaskDetailActions } from "@/components/tasks/task-detail-actions";
import { CommentList } from "@/components/tasks/comment-list";
import type { CommentRow } from "@/components/tasks/comment-list";
import { CommentForm } from "@/components/tasks/comment-form";
import { AttachmentSection } from "@/components/attachments/attachment-section";
import type { AttachmentMeta } from "@/components/attachments/attachment-section";
import { ActivityFeed } from "@/components/projects/activity-feed";
import type { ActivityFeedEntry } from "@/components/projects/activity-feed";
import { listWorkspaceMemberOptions } from "../../projects/_queries";
import {
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import { cn, dueState, fmtDate, fmtHours } from "@/lib/utils";
import type { TaskPriority, TaskStatus } from "@/types";

/** Container-chip tones for the task status badge (Stitch spec). */
const TASK_STATUS_TONE: Record<TaskStatus, BadgeTone> = {
  BACKLOG: "neutral",
  TODO: "neutral",
  IN_PROGRESS: "info",
  IN_REVIEW: "warning",
  COMPLETED: "success",
};

/** Priority chip tones: High/Urgent = danger, Medium = warning, Low = neutral. */
const TASK_PRIORITY_TONE: Record<TaskPriority, BadgeTone> = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "danger",
  URGENT: "danger",
};

/**
 * Task detail: header with id chip, status/priority + quick actions, meta
 * grid, description, comments (server-rendered list + client composer),
 * attachments and the task's activity trail.
 */
export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  let ctx: ReturnType<typeof requireTask>;
  try {
    ctx = requireTask(id, user.id);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
  const { task, project, workspace, role } = ctx;
  const db = getDb();

  const people = db
    .prepare(
      `SELECT a.name AS assignee_name, a.avatar_color AS assignee_color,
              c.name AS creator_name, c.avatar_color AS creator_color
       FROM tasks t
       LEFT JOIN users a ON a.id = t.assignee_id
       JOIN users c ON c.id = t.created_by
       WHERE t.id = ?`
    )
    .get(task.id) as {
    assignee_name: string | null;
    assignee_color: string | null;
    creator_name: string;
    creator_color: string;
  };

  const comments = db
    .prepare(
      `SELECT tc.id, tc.body, tc.created_at,
              u.name AS author_name, u.avatar_color AS author_color
       FROM task_comments tc
       JOIN users u ON u.id = tc.author_id
       WHERE tc.task_id = ?
       ORDER BY tc.created_at ASC`
    )
    .all(task.id) as CommentRow[];

  const attachments = db
    .prepare(
      `SELECT ta.id, ta.file_name, ta.mime_type, ta.size_bytes, ta.created_at,
              u.name AS uploaded_by_name
       FROM task_attachments ta
       JOIN users u ON u.id = ta.uploaded_by
       WHERE ta.task_id = ?
       ORDER BY ta.created_at DESC`
    )
    .all(task.id) as AttachmentMeta[];

  const activity = db
    .prepare(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.entity_label,
              al.metadata, al.created_at, al.actor_id,
              u.name AS actor_name, u.avatar_color AS actor_color
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_id
       WHERE al.workspace_id = ? AND al.entity_type = 'task' AND al.entity_id = ?
       ORDER BY al.created_at DESC
       LIMIT 15`
    )
    .all(workspace.id, task.id) as ActivityFeedEntry[];

  const members = listWorkspaceMemberOptions(workspace.id);

  const mod = canModifyTask(ctx, user.id);
  const canDelete = can(role, "task.delete");
  const canComment = can(role, "comment.create");
  const canUpload = can(role, "attachment.upload");
  const canDeleteAttachment = can(role, "attachment.delete");

  const due = dueState(task.due_date);
  const hasHours = task.estimated_hours !== null || task.actual_hours !== null;

  return (
    <div>
      <nav
        className="mb-4 flex items-center gap-1.5 text-[13px]"
        aria-label="Breadcrumb"
      >
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1 text-secondary transition-colors hover:text-slate-900"
        >
          Tasks
        </Link>
        <span className="text-slate-300" aria-hidden>
          /
        </span>
        <span className="truncate font-medium text-slate-900">{task.title}</span>
      </nav>

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-md bg-secondary-container px-2 py-0.5 font-mono text-xs text-secondary"
                title={task.id}
                aria-label={`Task id ${task.id}`}
              >
                #{task.id.slice(0, 8)}
              </span>
              <Badge tone={TASK_STATUS_TONE[task.status]} dot>
                {TASK_STATUS_LABEL[task.status]}
              </Badge>
              <Badge tone={TASK_PRIORITY_TONE[task.priority]}>
                {TASK_PRIORITY_LABEL[task.priority]} priority
              </Badge>
              {task.completed_at && (
                <span className="text-[13px] font-medium text-success">
                  Completed {fmtDate(task.completed_at)}
                </span>
              )}
            </div>
            <h1 className="mt-2.5 text-[22px] font-bold tracking-[-0.015em] text-slate-900">
              {task.title}
            </h1>
          </div>
          {(mod.allowed || canDelete) && (
            <TaskDetailActions
              task={task}
              projectName={project.name}
              members={members}
              canEdit={mod.allowed}
              editScope={mod.scope === "assigned" ? "assigned" : "any"}
              canDelete={canDelete}
            />
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border-subtle pt-4 text-[13px] sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-400">Assignee</dt>
            <dd className="mt-1.5">
              {people.assignee_name ? (
                <AvatarWithName
                  name={people.assignee_name}
                  color={people.assignee_color ?? undefined}
                />
              ) : (
                <span className="text-[13px] text-slate-400">Unassigned</span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Project</dt>
            <dd className="mt-1.5">
              <Link
                href={`/projects/${project.id}`}
                className="inline-flex items-center rounded-md bg-secondary-container px-2 py-0.5 font-medium text-on-secondary-container transition-colors hover:bg-surface-container-high"
              >
                {project.name}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Due date</dt>
            <dd className="mt-1.5">
              <span
                className={cn(
                  "tabular-nums",
                  due === "overdue"
                    ? "font-medium text-error"
                    : due === "today" || due === "soon"
                      ? "font-medium text-warning"
                      : "text-slate-700"
                )}
              >
                {task.due_date ? fmtDate(task.due_date) : "No due date"}
                {due === "overdue" && " · overdue"}
                {due === "today" && " · today"}
              </span>
            </dd>
          </div>
          {hasHours && (
            <div>
              <dt className="text-xs text-slate-400">Hours</dt>
              <dd className="mt-1.5 tabular-nums text-slate-700">
                Est. {fmtHours(task.estimated_hours)} · Actual{" "}
                {fmtHours(task.actual_hours)}
              </dd>
            </div>
          )}
        </dl>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Description" />
            <CardBody>
              {task.description ? (
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-secondary">
                  {task.description}
                </p>
              ) : (
                <p className="text-sm text-slate-400">No description provided.</p>
              )}
              <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-slate-400">
                Created by{" "}
                <span className="font-medium text-secondary">
                  {people.creator_name}
                </span>{" "}
                · {fmtDate(task.created_at)}
                {task.start_date && (
                  <> · Start {fmtDate(task.start_date)}</>
                )}
                {" · "}Last updated {fmtDate(task.updated_at)}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`Comments (${comments.length})`}
              subtitle="Coordinate with the team directly on this task"
            />
            <CommentList comments={comments} />
            <CommentForm taskId={task.id} canComment={canComment} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardBody>
              <AttachmentSection
                taskId={task.id}
                canUpload={canUpload}
                canDelete={canDeleteAttachment}
                initial={attachments}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Activity"
              subtitle="Last 15 events of this task"
            />
            <ActivityFeed
              entries={activity}
              compact
              emptyLabel="No activity recorded yet."
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
