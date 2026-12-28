import Link from "next/link";
import { CalendarRange, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { ProgressBar } from "@/components/shared/stat-card";
import {
  PROJECT_STATUS_CLASS,
  PROJECT_STATUS_LABEL,
  PROJECT_PRIORITY_LABEL,
} from "@/lib/constants";
import { cn, dueState, fmtDate, pct } from "@/lib/utils";
import type { ProjectPriority, ProjectStatus } from "@/types";
import type { MemberAvatar, ProjectListRow } from "@/app/(app)/projects/_queries";

/** Priority badge palette for projects (mirrors the task priority tones). */
const PROJECT_PRIORITY_CLASS: Record<ProjectPriority, string> = {
  LOW: "bg-slate-100 text-slate-600 border-slate-200",
  MEDIUM: "bg-sky-50 text-sky-700 border-sky-200",
  HIGH: "bg-orange-50 text-orange-700 border-orange-200",
  CRITICAL: "bg-red-50 text-red-700 border-red-200",
};

const MAX_MEMBER_AVATARS = 4;

export function ProjectCard({
  project,
  members,
}: {
  project: ProjectListRow;
  members: MemberAvatar[];
}) {
  const progress = pct(project.completed_tasks, project.total_tasks);
  const done = project.status === "COMPLETED" || project.status === "ARCHIVED";
  const overdue =
    !done &&
    project.end_date !== null &&
    dueState(project.end_date) === "overdue";
  const shownMembers = members.slice(0, MAX_MEMBER_AVATARS);
  const extraMembers = members.length - shownMembers.length;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="group block h-full rounded-xl focus-visible:outline-none"
      aria-label={`Open project ${project.name}`}
    >
      <Card className="flex h-full flex-col p-5 transition-shadow group-hover:shadow-md">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700">
            {project.name}
          </h3>
          <p className="mt-1 line-clamp-2 min-h-[2rem] text-xs leading-4 text-slate-500">
            {project.description || "No description yet."}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge className={PROJECT_STATUS_CLASS[project.status]}>
            {PROJECT_STATUS_LABEL[project.status]}
          </Badge>
          <Badge className={PROJECT_PRIORITY_CLASS[project.priority]}>
            {PROJECT_PRIORITY_LABEL[project.priority]} priority
          </Badge>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarRange className="h-3.5 w-3.5 text-slate-400" aria-hidden />
          {project.start_date || project.end_date ? (
            <span>
              {fmtDate(project.start_date)} – {fmtDate(project.end_date)}
            </span>
          ) : (
            <span className="text-slate-400">No dates set</span>
          )}
          {overdue && (
            <span className="ml-auto inline-flex items-center gap-1 font-medium text-red-600">
              <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
              Overdue
            </span>
          )}
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {project.completed_tasks}/{project.total_tasks} tasks completed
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
          <ProgressBar value={progress} tone={progress === 100 ? "success" : "brand"} />
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <div className="flex min-w-0 items-center gap-2">
            <Avatar name={project.owner_name} color={project.owner_color} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-slate-800">
                {project.owner_name}
              </p>
              <p className="text-[10px] uppercase tracking-wide text-slate-400">
                Owner
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center">
            <div className="flex -space-x-1.5">
              {shownMembers.map((m) => (
                <span key={m.user_id} className="rounded-full ring-2 ring-white">
                  <Avatar name={m.name} color={m.avatar_color} size="xs" />
                </span>
              ))}
            </div>
            {extraMembers > 0 && (
              <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                +{extraMembers}
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
}
