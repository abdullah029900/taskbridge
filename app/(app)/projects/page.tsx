import Link from "next/link";
import { FolderKanban, FolderOpen, LayoutGrid, Search, Table2 } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectCreateButton } from "@/components/projects/project-create-button";
import { ProjectDeepLink } from "@/components/projects/project-deep-link";
import {
  listProjectsWithStats,
  listWorkspaceMemberOptions,
  memberAvatarsByProject,
  projectStatusCounts,
  type ProjectListRow,
} from "./_queries";
import { cn, fmtDate, pct } from "@/lib/utils";
import { PROJECT_PRIORITY_LABEL, PROJECT_STATUS_LABEL } from "@/lib/constants";
import type { ProjectPriority, ProjectStatus } from "@/types";

/**
 * Projects list of the active workspace: page header with grid/table view
 * toggle, a filter bar (real name search wired to ?q= and status pills with
 * real counts on ?status=), and the selected view. Archived projects are only
 * shown when the "Archived" filter is selected.
 */

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "planning", label: "Planning" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
] as const;

type FilterValue = (typeof STATUS_FILTERS)[number]["value"];

const FILTER_TO_STATUS: Record<FilterValue, ProjectStatus | undefined> = {
  all: undefined,
  active: "ACTIVE",
  planning: "PLANNING",
  on_hold: "ON_HOLD",
  completed: "COMPLETED",
  archived: "ARCHIVED",
};

const PROJECT_STATUS_TONE: Record<ProjectStatus, BadgeTone> = {
  PLANNING: "neutral",
  ACTIVE: "info",
  ON_HOLD: "warning",
  COMPLETED: "success",
  ARCHIVED: "neutral",
};

const PROJECT_PRIORITY_TONE: Record<ProjectPriority, BadgeTone> = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "danger",
  CRITICAL: "danger",
};

/** Builds an href that preserves the current search query and status. */
function projectsHref(
  view: "grid" | "table",
  filter: FilterValue,
  q: string
): string {
  const params = new URLSearchParams();
  if (view === "table") params.set("view", "table");
  if (filter !== "all") params.set("status", filter);
  if (q) params.set("q", q);
  const qs = params.toString();
  return qs ? `/projects?${qs}` : "/projects";
}

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) {
    return (
      <EmptyState
        icon={FolderKanban}
        title="No workspace"
        description="Create a workspace first to start organizing projects."
      />
    );
  }
  const { workspace, role } = active;

  const sp = await searchParams;
  const first = (key: string) => {
    const v = sp[key];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const raw = first("status");
  const filter: FilterValue = STATUS_FILTERS.some((f) => f.value === raw)
    ? (raw as FilterValue)
    : "all";
  const statusFilter = FILTER_TO_STATUS[filter];
  const q = first("q").trim();
  const view: "grid" | "table" = first("view") === "table" ? "table" : "grid";

  const counts = projectStatusCounts(workspace.id);
  const totalProjects =
    counts.PLANNING + counts.ACTIVE + counts.ON_HOLD + counts.COMPLETED + counts.ARCHIVED;

  const projects = listProjectsWithStats(workspace.id, statusFilter, q);
  const avatars = memberAvatarsByProject(workspace.id);
  const members = listWorkspaceMemberOptions(workspace.id);
  const canCreate = can(role, "project.create");

  const currentFilter = STATUS_FILTERS.find((f) => f.value === filter)!;
  const deepProject = first("project");

  /** Real per-status counts for the filter pills. */
  const pillCounts: Record<FilterValue, number> = {
    all: totalProjects,
    active: counts.ACTIVE,
    planning: counts.PLANNING,
    on_hold: counts.ON_HOLD,
    completed: counts.COMPLETED,
    archived: counts.ARCHIVED,
  };

  const gridView = (
    <div className="grid items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => (
        <ProjectCard
          key={project.id}
          project={project}
          members={avatars.get(project.id) ?? []}
        />
      ))}
    </div>
  );

  const tableView = <ProjectsTable projects={projects} />;

  return (
    <div className="flex flex-col gap-5">
      {deepProject && <ProjectDeepLink projectId={deepProject} />}
      <PageHeader
        title="Projects"
        subtitle="Manage active initiatives, milestones, and cross-functional delivery timelines."
        actions={
          <>
            {/* Grid / Table view toggle (segmented control) */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-container p-1">
              <Link
                href={projectsHref("grid", filter, q)}
                aria-current={view === "grid" ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
                  view === "grid"
                    ? "bg-surface text-slate-900 shadow-sm"
                    : "text-secondary hover:text-slate-900"
                )}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden />
                Grid
              </Link>
              <Link
                href={projectsHref("table", filter, q)}
                aria-current={view === "table" ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
                  view === "table"
                    ? "bg-surface text-slate-900 shadow-sm"
                    : "text-secondary hover:text-slate-900"
                )}
              >
                <Table2 className="h-4 w-4" aria-hidden />
                Table
              </Link>
            </div>
            {canCreate && (
              <ProjectCreateButton workspaceId={workspace.id} members={members} />
            )}
          </>
        }
      />

      {/* Search + status filter pills */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
        {/* Real project search — GET form wired to the ?q= filter */}
        <form action="/projects" method="get" className="relative flex w-full items-center sm:w-72">
          {view === "table" && <input type="hidden" name="view" value="table" />}
          {filter !== "all" && <input type="hidden" name="status" value={filter} />}
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
            aria-hidden
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="Search projects by name"
            placeholder="Search projects by name..."
            className="h-9 w-full rounded-md border border-border-subtle bg-surface py-1.5 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </form>

        <nav
          className="flex flex-wrap items-center gap-2"
          aria-label="Filter projects by status"
        >
          {STATUS_FILTERS.map((f) => {
            const isActive = f.value === filter;
            return (
              <Link
                key={f.value}
                href={projectsHref(view, f.value, q)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors duration-150",
                  isActive
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-canvas text-secondary hover:bg-surface-container hover:text-slate-900"
                )}
              >
                {f.label}
                <span className={cn("text-xs tabular-nums", isActive ? "opacity-70" : "opacity-60")}>
                  {pillCounts[f.value]}
                </span>
              </Link>
            );
          })}
        </nav>
      </Card>

      {projects.length === 0 ? (
        q ? (
          <EmptyState
            icon={Search}
            title={`No projects match "${q}"`}
            description="Try a different name or clear the search to see all projects."
            action={
              <Link href={projectsHref(view, filter, "")} className={buttonStyles("secondary", "sm")}>
                Clear search
              </Link>
            }
          />
        ) : totalProjects === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description={
              canCreate
                ? "Create your first project to start planning work, assigning tasks and tracking progress."
                : "Projects created in this workspace will appear here."
            }
            action={
              canCreate ? (
                <ProjectCreateButton
                  workspaceId={workspace.id}
                  members={members}
                />
              ) : undefined
            }
          />
        ) : (
          <EmptyState
            icon={FolderOpen}
            title={`No ${currentFilter.label.toLowerCase()} projects`}
            description="No projects match this filter. Try another status."
            action={
              <Link href={projectsHref(view, "all", q)} className={buttonStyles("primary")}>
                View all projects
              </Link>
            }
          />
        )
      ) : view === "table" ? (
        tableView
      ) : (
        gridView
      )}
    </div>
  );
}

/** Stitch table-standard view: project, status, priority, progress, deadline. */
function ProjectsTable({ projects }: { projects: ProjectListRow[] }) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
      <table className="w-full border-collapse text-left">
        <thead className="border-b border-border-subtle bg-canvas">
          <tr>
            {["Project", "Status", "Priority", "Progress", "Deadline"].map((h, i) => (
              <th
                key={h}
                scope="col"
                className={cn("px-4 py-3", i === 4 && "text-right")}
              >
                <span className="text-xs font-medium uppercase tracking-wider text-secondary">
                  {h}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {projects.map((p) => {
            const progress = pct(p.completed_tasks, p.total_tasks);
            return (
              <tr key={p.id} className="transition-colors duration-150 hover:bg-canvas">
                <td className="px-4 py-3">
                  <Link
                    href={`/projects/${p.id}`}
                    className="text-sm font-medium text-slate-900 hover:text-primary"
                  >
                    {p.name}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={PROJECT_STATUS_TONE[p.status]} dot>
                    {PROJECT_STATUS_LABEL[p.status]}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <Badge tone={PROJECT_PRIORITY_TONE[p.priority]}>
                    {PROJECT_PRIORITY_LABEL[p.priority]}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-[13px] tabular-nums text-slate-900">
                  {progress}% ({p.completed_tasks}/{p.total_tasks})
                </td>
                <td className="px-4 py-3 text-right text-[13px] tabular-nums text-secondary">
                  {p.end_date ? fmtDate(p.end_date) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
