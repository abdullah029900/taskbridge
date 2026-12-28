import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { AvatarWithName } from "@/components/ui/avatar";
import type { TeamMemberProductivity } from "@/lib/dashboard";

/**
 * Per-member completion counts for the current week — a compact companion
 * to the full contribution analytics on the team/analytics pages.
 */
export function TeamProductivity({ members }: { members: TeamMemberProductivity[] }) {
  return (
    <Card className="h-full">
      <CardHeader
        title="Team this week"
        subtitle="Completions since Monday"
        actions={
          <Link
            href="/team"
            className="text-xs font-medium text-brand-600 hover:text-brand-700"
          >
            View team
          </Link>
        }
      />
      <CardBody className="max-h-96 overflow-y-auto">
        <ul className="space-y-3.5">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-3">
              <AvatarWithName name={member.name} color={member.color} size="sm" />
              <div className="shrink-0 text-right">
                <p className="text-sm font-medium text-slate-800">
                  {member.completedThisWeek} done this week
                </p>
                <p className="text-xs text-slate-400">
                  {member.assignedActive} active
                </p>
              </div>
            </li>
          ))}
        </ul>
      </CardBody>
    </Card>
  );
}
