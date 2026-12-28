import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  FolderKanban,
  FolderOpen,
} from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectCreateButton } from "@/components/projects/project-create-button";
import { ProjectDeepLink } from "@/components/projects/project-deep-link";
import {
  listProjectsWithStats,
  listWorkspaceMemberOptions,
  memberAvatarsByProject,
  projectStatusCounts,
} from "./_queries";
import { cn } from "@/lib/utils";
import type { ProjectStatus } from "@/types";

/**
 * Projects list of the active workspace: aggregate stats, status filter chips
 * and a responsive card grid. Archived projects are only shown when the
 * "Archived" filter is selected.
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
  const raw = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const filter: FilterValue = STATUS_FILTERS.some((f) => f.value === raw)
    ? (raw as FilterValue)
    : "all";
  const statusFilter = FILTER_TO_STATUS[filter];

  const counts = projectStatusCounts(workspace.id);
  const totalProjects =
    counts.PLANNING + counts.ACTIVE + counts.ON_HOLD + counts.COMPLETED + counts.ARCHIVED;

  const projects = listProjectsWithStats(workspace.id, statusFilter);
  const avatars = memberAvatarsByProject(workspace.id);
  const members = listWorkspaceMemberOptions(workspace.id);
  const canCreate = can(role, "project.create");

  const currentFilter = STATUS_FILTERS.find((f) => f.value === filter)!;
  const deepProject = Array.isArray(sp.project) ? sp.project[0] : sp.project;

  return (
    <div>
      {deepProject && <ProjectDeepLink projectId={deepProject} />}
      <PageHeader
        title="Projects"
        subtitle={`Projects of ${workspace.name}`}
        actions={
          canCreate ? (
            <ProjectCreateButton workspaceId={workspace.id} members={members} />
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total projects"
          value={totalProjects}
          icon={FolderKanban}
          tone="brand"
          href="/projects"
        />
        <StatCard
          label="Active"
          value={counts.ACTIVE}
          icon={FolderOpen}
          tone="success"
          hint="currently in progress"
          href="/projects?status=active"
        />
        <StatCard
          label="Completed"
          value={counts.COMPLETED}
          icon={CheckCircle2}
          tone="success"
          hint="delivered"
          href="/projects?status=completed"
        />
        <StatCard
          label="Archived"
          value={counts.ARCHIVED}
          icon={Archive}
          hint="kept for the record"
          href="/projects?status=archived"
        />
      </div>

      <nav
        className="mb-5 flex flex-wrap items-center gap-1.5"
        aria-label="Filter projects by status"
      >
        {STATUS_FILTERS.map((f) => {
          const isActive = f.value === filter;
          const href =
            f.value === "all" ? "/projects" : `/projects?status=${f.value}`;
          return (
            <Link
              key={f.value}
              href={href}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                isActive
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      {projects.length === 0 ? (
        totalProjects === 0 ? (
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
              <Link
                href="/projects"
                className="inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                View all projects
              </Link>
            }
          />
        )
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              members={avatars.get(project.id) ?? []}
            />
          ))}
        </div>
      )}
    </div>
  );
}
