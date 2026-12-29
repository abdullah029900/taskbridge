import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { ROLE_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";

/**
 * Team member card for the workspace Team page (Stitch spec: avatar header,
 * role chip, 2x2 stat tiles, projects + view-profile footer). The whole card
 * links to the member detail page (/team/[memberId]).
 */

/** Role badge tones used on the team pages (Stitch container tones). */
export const ROLE_BADGE_CLASS: Record<WorkspaceRole, string> = {
  OWNER: "bg-primary-container text-on-primary-container",
  MANAGER: "bg-info-container text-on-info-container",
  MEMBER: "bg-secondary-container text-on-secondary-container",
  VIEWER: "bg-surface-container text-secondary",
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
    <div className="flex flex-col gap-0.5 rounded-lg border border-border-subtle bg-canvas p-2.5">
      <span className="text-xs text-secondary">{label}</span>
      <span className={cn("text-base font-semibold tracking-[-0.005em] tabular-nums", valueClass)}>
        {value}
      </span>
    </div>
  );
}

export function MemberCard({ member }: { member: MemberCardData }) {
  const projectNames = member.projects.map((p) => p.name).join(", ");

  return (
    <Link
      href={`/team/${member.userId}`}
      className="group block focus-visible:outline-none"
      aria-label={`View profile and contribution for ${member.name}`}
    >
      <Card className="flex h-full flex-col gap-4 p-5 transition-shadow duration-150 group-hover:shadow-md">
        {/* Identity header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={member.name} color={member.avatarColor} size="lg" />
            <div className="flex min-w-0 flex-col">
              <h2 className="truncate text-base font-semibold tracking-[-0.005em] text-slate-900">
                {member.name}
              </h2>
              <span className="truncate text-[13px] text-secondary" title={member.email}>
                {member.email}
              </span>
            </div>
          </div>
          <RoleBadge role={member.role} className="shrink-0" />
        </div>

        {/* 2x2 task stat tiles */}
        <div className="grid grid-cols-2 gap-2">
          <MiniStat label="Assigned" value={member.assigned} valueClass="text-slate-900" />
          <MiniStat label="Completed" value={member.completed} valueClass="text-success" />
          <MiniStat label="Pending" value={member.pending} valueClass="text-info" />
          <MiniStat
            label="Overdue"
            value={member.overdue}
            valueClass={member.overdue > 0 ? "text-error" : "text-slate-900"}
          />
        </div>

        {/* Footer: linked projects + profile link */}
        <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-3.5">
          <span className="truncate text-[13px] text-secondary" title={projectNames}>
            {projectNames || "Not on any project yet"}
          </span>
          <span className="shrink-0 text-[13px] font-medium text-primary group-hover:underline">
            View profile
          </span>
        </div>
      </Card>
    </Link>
  );
}
