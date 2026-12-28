import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarRange, SquareCheckBig, TriangleAlert } from "lucide-react";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { can, requireProject, HttpError } from "@/server/authz";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { ProgressBar } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectActions } from "@/components/projects/project-actions";
import { ProjectMembersButton } from "@/components/projects/project-members-button";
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
  PROJECT_STATUS_CLASS,
  PROJECT_STATUS_LABEL,
  ROLE_LABEL,
} from "@/lib/constants";
import { cn, dueState, fmtDate, pct } from "@/lib/utils";
import type { ProjectPriority } from "@/types";

/** Priority badge palette (mirrors the projects list card). */
const PROJECT_PRIORITY_CLASS: Record<ProjectPriority, string> = {
  LOW: "bg-slate-100 text-slate-600 border-slate-200",
  MEDIUM: "bg-sky-50 text-sky-700 border-sky-200",
  HIGH: "bg-orange-50 text-orange-700 border-orange-200",
  CRITICAL: "bg-red-50 text-red-700 border-red-200",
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

  const canEdit =
    can(role, "project.update") || isProjectManager(project.id, user.id);
  const canArchive = can(role, "project.archive");
  const canCreateTask = can(role, "task.create") && project.status !== "ARCHIVED";

  const overdue =
    project.end_date !== null &&
    project.status !== "COMPLETED" &&
    project.status !== "ARCHIVED" &&
    dueState(project.end_date) === "overdue";

  return (
    <div>
      <nav
        className="mb-4 flex items-center gap-1.5 text-sm"
        aria-label="Breadcrumb"
      >
        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-slate-500 transition-colors hover:text-slate-900"
        >
          Projects
        </Link>
        <span className="text-slate-300" aria-hidden>
          /
        </span>
        <span className="truncate font-medium text-slate-900">{project.name}</span>
      </nav>

      <PageHeader
        title={project.name}
        subtitle={`${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} · created ${fmtDate(project.created_at)}`}
        actions={
          <ProjectActions
            project={project}
            canEdit={canEdit}
            canArchive={canArchive}
          />
        }
      />

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={PROJECT_STATUS_CLASS[project.status]}>
            {PROJECT_STATUS_LABEL[project.status]}
          </Badge>
          <Badge className={PROJECT_PRIORITY_CLASS[project.priority]}>
            {PROJECT_PRIORITY_LABEL[project.priority]} priority
          </Badge>
          <span className="flex items-center gap-1.5 text-xs text-slate-500">
            <CalendarRange className="h-3.5 w-3.5 text-slate-400" aria-hidden />
            {project.start_date || project.end_date ? (
              <>
                {fmtDate(project.start_date)} – {fmtDate(project.end_date)}
              </>
            ) : (
              <span className="text-slate-400">No dates set</span>
            )}
          </span>
          {overdue && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
              End date passed
            </span>
          )}
          <span className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            <span>
              Project owner:{" "}
              <span className="font-medium text-slate-700">
                {owner?.name ?? "Unknown"}
              </span>
            </span>
          </span>
        </div>
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {completedTasks}/{tasks.length} tasks completed
            </span>
            <span
              className={cn(
                "font-semibold",
                progress === 100 ? "text-emerald-600" : "text-slate-700"
              )}
            >
              {progress}%
            </span>
          </div>
          <ProgressBar
            value={progress}
            tone={progress === 100 ? "success" : "brand"}
          />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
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
                      ? "This project is archived — its task history is preserved below."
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

          <Card>
            <CardHeader
              title="Recent activity"
              subtitle="Last 15 events of this project"
            />
            <ActivityFeed
              entries={activity}
              emptyLabel="No activity in this project yet."
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Description" />
            <CardBody>
              {project.description ? (
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                  {project.description}
                </p>
              ) : (
                <p className="text-sm text-slate-400">No description yet.</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title={`Members (${members.length})`}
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
                <p className="px-5 py-6 text-center text-xs text-slate-400">
                  No members yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {members.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-3 px-5 py-3">
                      <Avatar name={m.name} color={m.avatar_color} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {m.name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {m.ws_role ? ROLE_LABEL[m.ws_role] : "Workspace member"}
                        </p>
                      </div>
                      <Badge
                        className={
                          m.project_role === "MANAGER"
                            ? "bg-brand-50 text-brand-700 border-brand-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }
                      >
                        {m.project_role === "MANAGER" ? "Manager" : "Member"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
