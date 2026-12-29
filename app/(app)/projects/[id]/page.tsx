import Link from "next/link";
import { notFound } from "next/navigation";
import { SquareCheckBig, TriangleAlert } from "lucide-react";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { can, requireProject, HttpError } from "@/server/authz";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { ProgressBar } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectActions } from "@/components/projects/project-actions";
import { ProjectMembersButton } from "@/components/projects/project-members-button";
import { ProjectTabs } from "@/components/projects/project-tabs";
import { ActivityFeed } from "@/components/projects/activity-feed";
import type { ActivityFeedEntry } from "@/components/projects/activity-feed";
import { NewTaskButton } from "@/components/tasks/new-task-button";
import { TaskTable } from "@/components/tasks/task-table";
import { queryTasks } from "@/app/(app)/tasks/_queries";
import {
  isProjectManager,
  listProjectMembers,
  listWorkspaceMemberOptions,
} from "../_queries";
import {
  PROJECT_PRIORITY_LABEL,
  PROJECT_STATUS_LABEL,
  ROLE_LABEL,
} from "@/lib/constants";
import { cn, dueState, fmtDate, pct } from "@/lib/utils";
import type { ProjectPriority, ProjectStatus } from "@/types";

/** Container-chip tones for the project status badge (Stitch spec). */
const PROJECT_STATUS_TONE: Record<ProjectStatus, BadgeTone> = {
  PLANNING: "neutral",
  ACTIVE: "info",
  ON_HOLD: "warning",
  COMPLETED: "success",
  ARCHIVED: "neutral",
};

/** Priority chip tones: High = danger, Medium = warning, Low = neutral. */
const PROJECT_PRIORITY_TONE: Record<ProjectPriority, BadgeTone> = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "danger",
  CRITICAL: "danger",
};

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  let ctx: ReturnType<typeof requireProject>;
  try {
    ctx = requireProject(id, user.id);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
  const { project, workspace, role } = ctx;

  const members = listProjectMembers(project.id, workspace.id);
  const workspaceMembers = listWorkspaceMemberOptions(workspace.id);
  const tasks = queryTasks(workspace.id, { projectId: project.id }, { order: "board" });
  const owner = getDb()
    .prepare(`SELECT name FROM users WHERE id = ?`)
    .get(project.owner_id) as { name: string } | undefined;

  const activity = getDb()
    .prepare(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.entity_label,
              al.metadata, al.created_at, al.actor_id,
              u.name AS actor_name, u.avatar_color AS actor_color
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.actor_id
       WHERE al.workspace_id = ? AND al.project_id = ?
       ORDER BY al.created_at DESC
       LIMIT 15`
    )
    .all(workspace.id, project.id) as ActivityFeedEntry[];

  const completedTasks = tasks.filter((t) => t.status === "COMPLETED").length;
  const progress = pct(completedTasks, tasks.length);
  const inProgressTasks = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  const todoTasks = tasks.filter((t) => t.status === "TODO").length;
  const overdueTasks = tasks.filter(
    (t) =>
      t.status !== "COMPLETED" &&
      t.due_date !== null &&
      dueState(t.due_date) === "overdue"
  ).length;

  const canEdit =
    can(role, "project.update") || isProjectManager(project.id, user.id);
  const canArchive = can(role, "project.archive");
  const canCreateTask = can(role, "task.create") && project.status !== "ARCHIVED";

  const overdue =
    project.end_date !== null &&
    project.status !== "COMPLETED" &&
    project.status !== "ARCHIVED" &&
    dueState(project.end_date) === "overdue";

  const stats = [
    { label: "Completed", value: completedTasks, valueClass: "text-success" },
    { label: "In progress", value: inProgressTasks, valueClass: "text-info" },
    { label: "To do", value: todoTasks, valueClass: "text-slate-900" },
    { label: "Overdue", value: overdueTasks, valueClass: "text-error" },
  ];

  const timeline = [
    {
      label: "Created",
      value: fmtDate(project.created_at),
      dot: "bg-slate-400",
      valueClass: "text-secondary",
    },
    ...(project.start_date
      ? [
          {
            label: "Start",
            value: fmtDate(project.start_date),
            dot: "bg-primary",
            valueClass: "text-secondary",
          },
        ]
      : []),
    {
      label: "Deadline",
      value: project.end_date ? fmtDate(project.end_date) : "Not set",
      dot: overdue ? "bg-error" : "bg-surface-container-high",
      valueClass: overdue ? "font-medium text-error" : "text-secondary",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <nav className="flex items-center gap-1.5 text-[13px]" aria-label="Breadcrumb">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-secondary transition-colors hover:text-slate-900"
        >
          Projects
        </Link>
        <span className="text-slate-300" aria-hidden>
          /
        </span>
        <span className="truncate font-medium text-slate-900">{project.name}</span>
      </nav>

      {/* Project header card */}
      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 max-w-2xl flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={PROJECT_STATUS_TONE[project.status]} dot>
                {PROJECT_STATUS_LABEL[project.status]}
              </Badge>
              <Badge tone={PROJECT_PRIORITY_TONE[project.priority]}>
                {PROJECT_PRIORITY_LABEL[project.priority]} priority
              </Badge>
              <span className="text-[13px] tabular-nums text-secondary">
                Deadline: {project.end_date ? fmtDate(project.end_date) : "Not set"}
              </span>
              {overdue && (
                <span className="inline-flex items-center gap-1 text-[13px] font-medium text-error">
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                  Overdue
                </span>
              )}
              <span className="text-[13px] text-secondary">
                Owner {owner?.name ?? "Unknown"}
              </span>
            </div>
            <h1 className="text-[26px] font-semibold leading-9 tracking-[-0.02em] text-slate-900 sm:text-[28px]">
              {project.name}
            </h1>
            <p className="text-sm leading-5 text-secondary">
              {project.description || "No description yet."}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ProjectActions
              project={project}
              canEdit={canEdit}
              canArchive={canArchive}
            />
          </div>
        </div>

        {/* Overall progress bar */}
        <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-secondary">
              Overall milestone completion
            </span>
            <span className="text-[13px] font-medium tabular-nums text-primary">
              {progress}% · {completedTasks} of {tasks.length} tasks
            </span>
          </div>
          <ProgressBar
            value={progress}
            tone={
              project.status === "COMPLETED"
                ? "success"
                : project.status === "ON_HOLD"
                  ? "warning"
                  : "brand"
            }
            className="h-2.5"
          />
        </div>
      </Card>

      {/* Tabs: Overview / Tasks / Members */}
      <ProjectTabs
        tasksCount={tasks.length}
        membersCount={members.length}
        overview={
          <div className="grid items-stretch gap-4 lg:grid-cols-3">
            <Card className="flex flex-col gap-4 p-5">
              <h2 className="text-base font-semibold tracking-[-0.005em] text-slate-900">
                Project statistics
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {stats.map((s) => (
                  <div
                    key={s.label}
                    className="flex flex-col gap-1 rounded-lg border border-border-subtle bg-canvas p-3"
                  >
                    <p className="text-[13px] text-secondary">{s.label}</p>
                    <p
                      className={cn(
                        "text-[22px] font-semibold leading-7 tracking-[-0.015em] tabular-nums",
                        s.valueClass
                      )}
                    >
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="flex flex-col gap-4 p-5">
              <h2 className="text-base font-semibold tracking-[-0.005em] text-slate-900">
                Project timeline
              </h2>
              <div className="flex flex-col gap-3.5">
                {timeline.map((row) => (
                  <div key={row.label} className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", row.dot)}
                    />
                    <div className="flex flex-col">
                      <span className="text-[13px] font-medium text-slate-900">
                        {row.label}
                      </span>
                      <span className={cn("text-[13px] tabular-nums", row.valueClass)}>
                        {row.value}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="h-full">
              <CardHeader title="Recent activity" />
              <ActivityFeed
                entries={activity}
                emptyLabel="No activity in this project yet."
              />
            </Card>
          </div>
        }
        tasks={
          <Card>
            <CardHeader
              title="Tasks"
              subtitle={`${completedTasks} of ${tasks.length} completed`}
              actions={
                canCreateTask ? (
                  <NewTaskButton
                    projects={[{ id: project.id, name: project.name }]}
                    members={workspaceMembers}
                    defaultProjectId={project.id}
                    label="Create task"
                  />
                ) : undefined
              }
            />
            {tasks.length === 0 ? (
              <CardBody>
                <EmptyState
                  icon={SquareCheckBig}
                  title="No tasks in this project"
                  description={
                    project.status === "ARCHIVED"
                      ? "This project is archived — its task history is preserved."
                      : canCreateTask
                        ? "Create the first task to start tracking work."
                        : "Tasks created for this project will appear here."
                  }
                />
              </CardBody>
            ) : (
              <CardBody className="overflow-hidden p-0">
                <TaskTable tasks={tasks} hideProjectColumn />
              </CardBody>
            )}
          </Card>
        }
        members={
          <Card>
            <CardHeader
              title="Project members & managers"
              actions={
                canEdit ? (
                  <ProjectMembersButton
                    projectId={project.id}
                    projectName={project.name}
                    members={members}
                    workspaceMembers={workspaceMembers}
                  />
                ) : undefined
              }
            />
            <CardBody className="p-0">
              {members.length === 0 ? (
                <p className="px-5 py-6 text-center text-[13px] text-slate-400">
                  No members yet.
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle">
                  {members.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-3 px-5 py-3">
                      <Avatar name={m.name} color={m.avatar_color} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {m.name}
                        </p>
                        <p className="text-[13px] text-secondary">
                          {m.ws_role ? ROLE_LABEL[m.ws_role] : "Workspace member"}
                        </p>
                      </div>
                      <Badge tone={m.project_role === "MANAGER" ? "brand" : "neutral"}>
                        {m.project_role === "MANAGER" ? "Project manager" : "Member"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        }
      />
    </div>
  );
}
