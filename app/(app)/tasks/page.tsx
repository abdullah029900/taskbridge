import Link from "next/link";
import { SearchX, SquareCheckBig } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardBody } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { KanbanBoard } from "@/components/tasks/kanban-board";
import { TaskTable } from "@/components/tasks/task-table";
import { TaskFilters } from "@/components/tasks/task-filters";
import { ViewToggle } from "@/components/tasks/view-toggle";
import { NewTaskButton } from "@/components/tasks/new-task-button";
import { Pagination } from "@/components/tasks/pagination";
import { TaskDeepLink } from "@/components/tasks/task-deep-link";
import { countTasks, queryTasks } from "./_queries";
import {
  listProjectOptions,
  listWorkspaceMemberOptions,
} from "../projects/_queries";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/constants";
import type { TaskWithPeople } from "@/types";
import type { TaskListFilters } from "./_queries";

/**
 * The task module centerpiece: kanban board (default) or table view, driven
 * entirely by URL search params (?view= ?project= ?assignee= ?priority=
 * ?status= ?q= ?mine=1 ?page=). All filtering happens server-side in a
 * single JOIN query; the board is capped, the table paginated.
 */

const BOARD_CAP = 500;
const PAGE_SIZE = 25;

function firstValue(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? "";
  return v ?? "";
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) {
    return (
      <EmptyState
        icon={SquareCheckBig}
        title="No workspace"
        description="Create a workspace first to start working on tasks."
      />
    );
  }
  const { workspace, role } = active;

  const sp = await searchParams;
  const view = firstValue(sp.view) === "table" ? "table" : "board";
  const mine = firstValue(sp.mine) === "1";
  const q = firstValue(sp.q).trim();

  const projects = listProjectOptions(workspace.id);
  const members = listWorkspaceMemberOptions(workspace.id);
  const projectIds = new Set(projects.map((p) => p.id));
  const memberIds = new Set(members.map((m) => m.id));

  const rawProject = firstValue(sp.project);
  const projectFilter = projectIds.has(rawProject) ? rawProject : "";
  const rawAssignee = firstValue(sp.assignee);
  const assigneeFilter = mine
    ? user.id
    : memberIds.has(rawAssignee)
      ? rawAssignee
      : "";
  const rawPriority = firstValue(sp.priority);
  const priorityFilter = (TASK_PRIORITIES as string[]).includes(rawPriority)
    ? rawPriority
    : "";
  const rawStatus = firstValue(sp.status);
  const statusFilter = (TASK_STATUSES as string[]).includes(rawStatus)
    ? rawStatus
    : "";

  const filters: TaskListFilters = {};
  if (projectFilter) filters.projectId = projectFilter;
  if (assigneeFilter) filters.assigneeId = assigneeFilter;
  if (priorityFilter) filters.priority = priorityFilter as TaskListFilters["priority"];
  if (statusFilter) filters.status = statusFilter as TaskListFilters["status"];
  if (q) filters.q = q;

  const total = countTasks(workspace.id, filters);

  // Shared query params for pagination + view toggle (page handled separately).
  const sharedParams: Record<string, string> = {};
  if (projectFilter) sharedParams.project = projectFilter;
  if (assigneeFilter && !mine) sharedParams.assignee = assigneeFilter;
  if (priorityFilter) sharedParams.priority = priorityFilter;
  if (statusFilter) sharedParams.status = statusFilter;
  if (q) sharedParams.q = q;
  if (mine) sharedParams.mine = "1";

  const hasActiveFilters =
    !!(
      projectFilter ||
      assigneeFilter ||
      priorityFilter ||
      statusFilter ||
      q ||
      mine
    );

  const canCreate = can(role, "task.create");
  const canDragAny = can(role, "task.update.any");
  const canDragAssigned = can(role, "task.update.assigned");

  let boardTasks: TaskWithPeople[] = [];
  let tableTasks: TaskWithPeople[] = [];
  let capped = false;
  let page = Math.max(1, parseInt(firstValue(sp.page) || "1", 10) || 1);
  let totalPages = 1;

  if (view === "board") {
    boardTasks = queryTasks(workspace.id, filters, {
      order: "board",
      limit: BOARD_CAP,
    });
    capped = total > BOARD_CAP;
  } else {
    totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    page = Math.min(page, totalPages);
    tableTasks = queryTasks(workspace.id, filters, {
      order: "recent",
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    });
  }

  const deepTask = firstValue(sp.task);

  return (
    <div>
      {deepTask && <TaskDeepLink taskId={deepTask} />}

      <PageHeader
        title="Tasks"
        subtitle={
          hasActiveFilters
            ? `${total} ${total === 1 ? "task matches" : "tasks match"} the current filters`
            : `${total} ${total === 1 ? "task" : "tasks"} in ${workspace.name}`
        }
        actions={
          <>
            <ViewToggle view={view} params={sharedParams} />
            {canCreate && (
              <NewTaskButton
                projects={projects}
                members={members}
                defaultProjectId={projectFilter || undefined}
              />
            )}
          </>
        }
      />

      <div className="mb-5">
        <TaskFilters
          projects={projects}
          members={members}
          current={{
            project: projectFilter,
            assignee: mine ? "" : assigneeFilter,
            priority: priorityFilter,
            status: statusFilter,
            q,
            mine,
          }}
          view={view}
        />
      </div>

      {total === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={SearchX}
            title="No tasks match these filters"
            description="Try adjusting or clearing the filters to see more tasks."
            action={
              <Link href={view === "table" ? "/tasks?view=table" : "/tasks"} className={buttonStyles("primary")}>
                Clear filters
              </Link>
            }
          />
        ) : (
          <EmptyState
            icon={SquareCheckBig}
            title="No tasks yet"
            description={
              canCreate
                ? "Create the first task and track it from backlog to done on the board."
                : "Tasks created in this workspace will appear here."
            }
            action={
              canCreate ? (
                <NewTaskButton projects={projects} members={members} />
              ) : undefined
            }
          />
        )
      ) : view === "board" ? (
        <>
          {capped && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Showing the first {BOARD_CAP} of {total} matching tasks. Refine
              the filters to narrow the view.
            </p>
          )}
          <KanbanBoard
            tasks={boardTasks}
            canDragAny={canDragAny}
            canDragAssigned={canDragAssigned}
            currentUserId={user.id}
          />
        </>
      ) : (
        <Card>
          <CardBody className="overflow-hidden p-0">
            <TaskTable tasks={tableTasks} />
          </CardBody>
          <Pagination
            page={page}
            totalPages={totalPages}
            params={{ ...sharedParams, view: "table" }}
          />
        </Card>
      )}
    </div>
  );
}
