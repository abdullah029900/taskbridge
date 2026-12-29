import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { ProgressBar } from "@/components/shared/stat-card";
import { PROJECT_STATUS_LABEL, PROJECT_PRIORITY_LABEL } from "@/lib/constants";
import { cn, dueState, fmtDate, pct } from "@/lib/utils";
import type { ProjectPriority, ProjectStatus } from "@/types";
import type { MemberAvatar, ProjectListRow } from "@/app/(app)/projects/_queries";

/** Container-chip tones for the project status badge (Stitch spec). */
const PROJECT_STATUS_TONE: Record<ProjectStatus, BadgeTone> = {
  PLANNING: "neutral",
  ACTIVE: "brand",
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
      className="group block h-full focus-visible:outline-none"
      aria-label={`Open project ${project.name}`}
    >
      <Card className="flex h-full flex-col p-5 transition-shadow group-hover:shadow-md">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={PROJECT_STATUS_TONE[project.status]} dot>
            {PROJECT_STATUS_LABEL[project.status]}
          </Badge>
          <Badge tone={PROJECT_PRIORITY_TONE[project.priority]}>
            {PROJECT_PRIORITY_LABEL[project.priority]} priority
          </Badge>
        </div>

        <h3 className="mt-3 truncate text-[16px] font-semibold tracking-[-0.005em] text-slate-900 group-hover:text-primary">
          {project.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-[13px] leading-[18px] text-secondary">
          {project.description || "No description yet."}
        </p>

        <div className="mt-4">
          <div className="flex items-center justify-between text-[13px]">
            <span className="tabular-nums text-secondary">
              {project.completed_tasks} / {project.total_tasks} tasks
            </span>
            <span className="font-medium tabular-nums text-slate-700">
              {progress}%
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
            className="mt-1.5"
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-subtle pt-3.5">
          <div className="flex items-center">
            {shownMembers.map((m, i) => (
              <span
                key={m.user_id}
                className={cn(i > 0 && "-ml-2", "rounded-full ring-2 ring-white")}
              >
                <Avatar name={m.name} color={m.avatar_color} size="xs" />
              </span>
            ))}
            {extraMembers > 0 && (
              <span className="ml-1.5 text-[11px] font-medium text-slate-400">
                +{extraMembers}
              </span>
            )}
          </div>
          <span
            className={cn(
              "text-[13px] tabular-nums",
              overdue ? "font-medium text-error" : "text-secondary"
            )}
          >
            {project.end_date ? `Due ${fmtDate(project.end_date)}` : "No due date"}
          </span>
        </div>
      </Card>
    </Link>
  );
}
