import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { AvatarWithName } from "@/components/ui/avatar";
import type { TeamMemberProductivity } from "@/lib/dashboard";

/**
 * Per-member completion counts for the current week — a compact companion
 * to the full contribution analytics on the team/analytics pages. Rendered
 * full-width with members laid out in a responsive grid.
 */
export function TeamProductivity({ members }: { members: TeamMemberProductivity[] }) {
  return (
    <Card>
      <CardHeader
        title="Team this week"
        subtitle="Completions since Monday"
        actions={
          <Link
            href="/team"
            className="text-[13px] font-medium text-primary hover:text-brand-700"
          >
            View team
          </Link>
        }
      />
      <CardBody className="max-h-96 overflow-y-auto">
        <ul className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-3">
              <AvatarWithName
                name={member.name}
                color={member.color}
                size="sm"
                sub={`${member.assignedActive} active`}
              />
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums text-slate-900">
                  {member.completedThisWeek}
                </p>
                <p className="text-[11px] text-slate-400">done this week</p>
              </div>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
