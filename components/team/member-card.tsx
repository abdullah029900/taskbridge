import Link from "next/link";
import { Card } from "@/components/ui/card";
import { AvatarWithName } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABEL } from "@/lib/constants";
import { cn, fmtDate } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";

/**
 * Team member card for the workspace Team page. The whole card links to the
 * member detail page (/team/[memberId]).
 */

/** Role badge tones used on the team pages (OWNER indigo, MANAGER violet, MEMBER sky, VIEWER slate). */
export const ROLE_BADGE_CLASS: Record<WorkspaceRole, string> = {
  OWNER: "border-indigo-200 bg-indigo-50 text-indigo-700",
  MANAGER: "border-violet-200 bg-violet-50 text-violet-700",
  MEMBER: "border-sky-200 bg-sky-50 text-sky-700",
  VIEWER: "border-slate-200 bg-slate-100 text-slate-600",
};

export function RoleBadge({ role, className }: { role: WorkspaceRole; className?: string }) {
  return (
    <Badge className={cn(ROLE_BADGE_CLASS[role], className)}>{ROLE_LABEL[role]}</Badge>
  );
}

export interface MemberCardData {
  userId: string;
  name: string;
  email: string;
  avatarColor: string;
  role: WorkspaceRole;
  joinedAt: string;
  assigned: number;
  completed: number;
  pending: number;
  overdue: number;
  projects: Array<{ id: string; name: string }>;
}

function MiniStat({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: number;
  valueClass?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 px-1 py-3">
      <span className={cn("text-base font-semibold tabular-nums", valueClass)}>{value}</span>
      <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
        {label}
      </span>
    </div>
  );
}

export function MemberCard({ member }: { member: MemberCardData }) {
  const visibleProjects = member.projects.slice(0, 3);
  const extraProjects = member.projects.length - visibleProjects.length;

  return (
    <Link
      href={`/team/${member.userId}`}
      className="group block rounded-xl focus-visible:outline-none"
      aria-label={`View profile and contribution for ${member.name}`}
    >
      <Card className="h-full transition-shadow duration-150 group-hover:shadow-md">
        <div className="flex items-start justify-between gap-3 px-5 pt-4">
          <AvatarWithName name={member.name} color={member.avatarColor} size="md" />
          <RoleBadge role={member.role} />
        </div>

        <div className="px-5 pt-2">
          <p className="truncate text-xs text-slate-500" title={member.email}>
            {member.email}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">Joined {fmtDate(member.joinedAt)}</p>
        </div>

        <dl className="mt-4 grid grid-cols-4 divide-x divide-slate-100 border-t border-slate-100">
          <div>
            <dt className="sr-only">Assigned tasks</dt>
            <dd>
              <MiniStat label="Assigned" value={member.assigned} valueClass="text-slate-900" />
            </dd>
          </div>
          <div>
            <dt className="sr-only">Completed tasks</dt>
            <dd>
              <MiniStat label="Done" value={member.completed} valueClass="text-emerald-600" />
            </dd>
          </div>
          <div>
            <dt className="sr-only">Pending tasks</dt>
            <dd>
              <MiniStat label="Pending" value={member.pending} valueClass="text-amber-600" />
            </dd>
          </div>
          <div>
            <dt className="sr-only">Overdue tasks</dt>
            <dd>
              <MiniStat
                label="Overdue"
                value={member.overdue}
                valueClass={member.overdue > 0 ? "text-red-600" : "text-slate-400"}
              />
            </dd>
          </div>
        </dl>

        <div className="border-t border-slate-100 px-5 py-3">
          {member.projects.length === 0 ? (
            <p className="text-xs text-slate-400">Not on any project yet</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleProjects.map((p) => (
                <span
                  key={p.id}
                  title={p.name}
                  className="max-w-[9rem] truncate rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                >
                  {p.name}
                </span>
              ))}
              {extraProjects > 0 && (
                <span
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500"
                  title={`${extraProjects} more ${extraProjects === 1 ? "project" : "projects"}`}
                >
                  +{extraProjects}
                </span>
              )}
            </div>
          )}
        </div>
      </Card>
    </Link>
  );
}
