import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users, BarChart3 } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { getDb } from "@/server/db";
import { buildContributionReport, type TaskLike, type FeedbackLike } from "@/server/contrib";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/team/member-card";
import { ContributionCard } from "@/components/team/contribution-card";
import { PeerFeedbackForm, StarRating } from "@/components/team/peer-feedback-form";
import {
  FEEDBACK_DIMENSION_LABEL,
  TASK_STATUS_CLASS,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import { cn, fmtDate, dueState, DUE_STATE_CLASS } from "@/lib/utils";
import type { FeedbackDimension, TaskPriority, TaskStatus, WorkspaceRole } from "@/types";

/**
 * Member detail page — profile, task lists, Contribution Intelligence metrics
 * for this member (shares computed against the whole team) and transparent
 * peer feedback.
 */

interface MemberRow {
  user_id: string;
  role: WorkspaceRole;
  joined_at: string;
  name: string;
  email: string;
  avatar_color: string;
}

interface ProjectRow {
  id: string;
  name: string;
  status: string;
}

interface MemberTaskRow {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  completed_at: string | null;
  project_name: string;
}

interface ReceivedFeedbackRow {
  id: string;
  dimension: FeedbackDimension;
  rating: number;
  comment: string;
  created_at: string;
  task_title: string | null;
  from_name: string;
  from_color: string;
}

function TaskItem({ task, showCompletedAt }: { task: MemberTaskRow; showCompletedAt?: boolean }) {
  const state = dueState(task.due_date);
  return (
    <li>
      <Link
        href={`/tasks?task=${task.id}`}
        className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-canvas"
      >
        <Badge className={cn("shrink-0", TASK_STATUS_CLASS[task.status])}>
          {TASK_STATUS_LABEL[task.status]}
        </Badge>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800" title={task.title}>
          {task.title}
        </span>
        <span className="hidden max-w-[10rem] shrink-0 truncate text-xs text-slate-400 sm:block" title={task.project_name}>
          {task.project_name}
        </span>
        <span className={cn("shrink-0 text-xs", showCompletedAt ? "text-slate-400" : DUE_STATE_CLASS[state])}>
          {showCompletedAt && task.completed_at
            ? `Completed ${fmtDate(task.completed_at)}`
            : task.due_date
              ? `Due ${fmtDate(task.due_date)}`
              : "No due date"}
        </span>
      </Link>
    </li>
  );
}

function TaskList({
  tasks,
  emptyText,
  showCompletedAt,
}: {
  tasks: MemberTaskRow[];
  emptyText: string;
  showCompletedAt?: boolean;
}) {
  if (tasks.length === 0) {
    return <p className="px-4 py-6 text-center text-xs text-slate-400">{emptyText}</p>;
  }
  return (
    <ul className="divide-y divide-border-subtle">
      {tasks.map((t) => (
        <TaskItem key={t.id} task={t} showCompletedAt={showCompletedAt} />
      ))}
    </ul>
  );
}

export default async function MemberDetailPage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId } = await params;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) {
    return (
      <div>
        <PageHeader title="Team member" />
        <EmptyState
          icon={Users}
          title="No workspace yet"
          description="Create a workspace first, then invite teammates to collaborate."
          action={
            <Link href="/workspaces" className={buttonStyles("primary", "md")}>
              Go to workspaces
            </Link>
          }
        />
      </div>
    );
  }

  const { workspace, role } = active;
  const db = getDb();

  const member = db
    .prepare(
      `SELECT m.user_id, m.role, m.created_at AS joined_at, u.name, u.email, u.avatar_color
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.workspace_id = ? AND m.user_id = ?`
    )
    .get(workspace.id, memberId) as MemberRow | undefined;
  if (!member) notFound();

  const isSelf = member.user_id === user.id;

  const projects = db
    .prepare(
      `SELECT p.id, p.name, p.status
       FROM project_members pm
       JOIN projects p ON p.id = pm.project_id
       WHERE pm.user_id = ? AND p.workspace_id = ? AND p.status != 'ARCHIVED'
       ORDER BY p.name COLLATE NOCASE`
    )
    .all(memberId, workspace.id) as ProjectRow[];

  const taskSelect = `
    SELECT t.id, t.title, t.status, t.priority, t.due_date, t.completed_at, p.name AS project_name
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    WHERE t.workspace_id = ? AND t.assignee_id = ?`;

  const activeTasks = db
    .prepare(
      `${taskSelect} AND t.status != 'COMPLETED'
       ORDER BY CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date ASC
       LIMIT 10`
    )
    .all(workspace.id, memberId) as MemberTaskRow[];

  const completedTasks = db
    .prepare(
      `${taskSelect} AND t.status = 'COMPLETED'
       ORDER BY t.completed_at DESC
       LIMIT 10`
    )
    .all(workspace.id, memberId) as MemberTaskRow[];

  const overdueTasksRaw = db
    .prepare(
      `${taskSelect} AND t.status != 'COMPLETED' AND t.due_date IS NOT NULL
       AND date(t.due_date) < date('now')
       ORDER BY t.due_date ASC
       LIMIT 11`
    )
    .all(workspace.id, memberId) as MemberTaskRow[];
  const hasMoreOverdue = overdueTasksRaw.length > 10;
  const overdueTasks = hasMoreOverdue ? overdueTasksRaw.slice(0, 10) : overdueTasksRaw;
  const overdueTotal = db
    .prepare(
      `SELECT COUNT(*) AS c
       FROM tasks
       WHERE workspace_id = ? AND assignee_id = ? AND status != 'COMPLETED'
         AND due_date IS NOT NULL AND date(due_date) < date('now')`
    )
    .get(workspace.id, memberId) as { c: number };

  // Contribution report — whole workspace so shares/averages are team-wide.
  const memberRows = db
    .prepare(`SELECT user_id FROM workspace_members WHERE workspace_id = ?`)
    .all(workspace.id) as Array<{ user_id: string }>;
  const allTasks = db
    .prepare(
      `SELECT assignee_id, status, due_date, start_date, estimated_hours, actual_hours, completed_at, created_at
       FROM tasks WHERE workspace_id = ?`
    )
    .all(workspace.id) as TaskLike[];
  const allFeedbacks = db
    .prepare(`SELECT to_user_id, dimension, rating FROM peer_feedback WHERE workspace_id = ?`)
    .all(workspace.id) as FeedbackLike[];
  const report = buildContributionReport(
    memberRows.map((r) => ({ userId: r.user_id })),
    allTasks,
    allFeedbacks
  );
  const contribution = report.members[memberId];
  const assignedCount = contribution?.workload.assignedTasks ?? 0;

  const received = db
    .prepare(
      `SELECT f.id, f.dimension, f.rating, f.comment, f.created_at,
              t.title AS task_title, u.name AS from_name, u.avatar_color AS from_color
       FROM peer_feedback f
       JOIN users u ON u.id = f.from_user_id
       LEFT JOIN tasks t ON t.id = f.task_id
       WHERE f.workspace_id = ? AND f.to_user_id = ?
       ORDER BY f.created_at DESC
       LIMIT 20`
    )
    .all(workspace.id, memberId) as ReceivedFeedbackRow[];

  const canGiveFeedback = can(role, "feedback.create") && !isSelf;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/team"
        className="inline-flex items-center gap-1 text-xs font-medium text-secondary transition-colors hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to team
      </Link>

      {/* Profile header card (Stitch spec) */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar
            name={member.name}
            color={member.avatar_color}
            size="lg"
            className="h-16 w-16 text-lg"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.015em] text-slate-900">
                {member.name}
              </h1>
              {isSelf && (
                <Badge className="bg-secondary-container text-on-secondary-container">You</Badge>
              )}
              <RoleBadge role={member.role} />
            </div>
            <span className="truncate text-sm text-secondary">
              {member.email} · Member since {fmtDate(member.joined_at)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {projects.length === 0 ? (
            <span className="text-[13px] text-slate-400">Not on any project yet</span>
          ) : (
            projects.map((p) => (
              <Link
                key={p.id}
                href={`/projects?project=${p.id}`}
                title={p.name}
                className="max-w-[12rem] truncate rounded-full bg-surface-container px-3 py-1 text-[13px] font-medium text-slate-900 transition-colors duration-150 hover:bg-surface-container-high"
              >
                {p.name}
              </Link>
            ))
          )}
        </div>
      </section>

      <div className="flex flex-col gap-6">

        {/* Tasks */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Assigned tasks"
              subtitle="Active tasks not yet completed"
            />
            <TaskList tasks={activeTasks} emptyText="No active tasks." />
          </Card>
          <Card>
            <CardHeader title="Completed" subtitle="Most recently completed tasks" />
            <TaskList tasks={completedTasks} emptyText="No completed tasks yet." showCompletedAt />
          </Card>
        </div>

        {overdueTasks.length > 0 && (
          <Card className="border-error/30">
            <CardHeader
              title={
                <span className="flex items-center gap-2 text-error">
                  Overdue
                  <span className="rounded bg-error-container px-1.5 py-0.5 text-[10px] font-semibold text-error">
                    {overdueTotal.c}
                  </span>
                </span>
              }
              subtitle="Assigned tasks past their due date and not completed"
            />
            <ul className="divide-y divide-error-container">
              {overdueTasks.map((t) => (
                <li key={t.id} className="bg-error-container/30">
                  <Link
                    href={`/tasks?task=${t.id}`}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-error-container/60"
                  >
                    <Badge className={cn("shrink-0", TASK_STATUS_CLASS[t.status])}>
                      {TASK_STATUS_LABEL[t.status]}
                    </Badge>
                    <span
                      className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800"
                      title={t.title}
                    >
                      {t.title}
                    </span>
                    <span className="hidden max-w-[10rem] shrink-0 truncate text-xs text-slate-400 sm:block" title={t.project_name}>
                      {t.project_name}
                    </span>
                    <span className="shrink-0 text-xs font-medium text-error">
                      Due {fmtDate(t.due_date)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {overdueTotal.c > overdueTasks.length && (
              <p className="border-t border-error-container px-4 py-2 text-xs text-secondary">
                {overdueTotal.c - overdueTasks.length} more overdue {overdueTotal.c - overdueTasks.length === 1 ? "task is" : "tasks are"} not shown — open the task list for the full picture.
              </p>
            )}
          </Card>
        )}

        {/* Contribution Intelligence */}
        <section aria-labelledby="contribution-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="contribution-heading" className="text-sm font-semibold text-slate-900">
              Contribution
            </h2>
            {can(role, "analytics.view") && (
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 transition-colors hover:text-brand-700"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                View team analytics
              </Link>
            )}
          </div>
          {contribution ? (
            <ContributionCard contribution={contribution} />
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No contribution data"
              description="Contribution metrics appear once this member is part of the workspace report."
            />
          )}
        </section>

        {/* Peer feedback */}
        <section aria-labelledby="feedback-heading">
          <div className="mb-3">
            <h2 id="feedback-heading" className="text-sm font-semibold text-slate-900">
              Peer feedback
            </h2>
            <p className="mt-0.5 text-xs text-secondary">
              Transparent by design — ratings are shown with the author's name.
            </p>
          </div>
          <div className={cn("grid gap-4", canGiveFeedback ? "lg:grid-cols-2" : "")}>
            {canGiveFeedback && (
              <PeerFeedbackForm toUserId={member.user_id} toUserName={member.name} />
            )}
            <Card>
              <CardHeader
                title="Received feedback"
                subtitle="Most recent first"
              />
              {received.length === 0 ? (
                <p className="px-5 py-6 text-center text-xs text-slate-400">
                  No feedback received yet.
                </p>
              ) : (
                <ul className="max-h-96 divide-y divide-border-subtle overflow-y-auto">
                  {received.map((r) => (
                    <li key={r.id} className="px-5 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Avatar name={r.from_name} color={r.from_color} size="sm" />
                          <span className="truncate text-sm font-medium text-slate-800">
                            {r.from_name}
                          </span>
                        </span>
                        <StarRating value={r.rating} />
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge className="border-border-subtle bg-canvas text-secondary">
                          {FEEDBACK_DIMENSION_LABEL[r.dimension]}
                        </Badge>
                        {r.task_title && (
                          <span
                            className="max-w-[14rem] truncate text-xs text-slate-400"
                            title={r.task_title}
                          >
                            on task “{r.task_title}”
                          </span>
                        )}
                        <span className="text-xs text-slate-400">{fmtDate(r.created_at)}</span>
                      </div>
                      {r.comment && <p className="mt-1.5 text-sm text-secondary">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </section>
      </div>
    </div>
  );
}
