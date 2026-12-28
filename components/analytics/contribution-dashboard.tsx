import { ContributionCard } from "@/components/team/contribution-card";
import type { ContributionReport } from "@/server/contrib";
import type { WorkspaceRole } from "@/types";

/**
 * Grid of per-member ContributionCards, sorted by workload share (descending).
 * Renders inside the analytics page; all numbers come from
 * buildContributionReport — nothing is invented here.
 */

export interface DashboardMember {
  userId: string;
  name: string;
  role: WorkspaceRole;
  avatarColor: string;
}

export function ContributionDashboard({
  members,
  report,
}: {
  members: DashboardMember[];
  report: ContributionReport;
}) {
  const sorted = [...members].sort(
    (a, b) =>
      (report.members[b.userId]?.workload.taskSharePct ?? 0) -
      (report.members[a.userId]?.workload.taskSharePct ?? 0)
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {sorted.map((m) => {
        const contribution = report.members[m.userId];
        if (!contribution) return null;
        return (
          <ContributionCard
            key={m.userId}
            member={{ name: m.name, role: m.role, avatarColor: m.avatarColor }}
            contribution={contribution}
          />
        );
      })}
    </div>
  );
}
