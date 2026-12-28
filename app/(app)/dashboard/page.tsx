import Link from "next/link";
import { format } from "date-fns";
import { BarChart3, Building2 } from "lucide-react";
import type { Metadata } from "next";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { sweepDeadlineNotifications } from "@/server/notify";
import { can } from "@/server/authz";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ROLE_LABEL } from "@/lib/constants";
import {
  getProjectProgress,
  getRecentActivity,
  getTaskCompletionByStatus,
  getTeamProductivity,
  getUpcomingDeadlines,
  getWeeklyProductivity,
  getWorkspaceStats,
} from "@/lib/dashboard";
import { StatCards } from "@/components/dashboard/stat-cards";
import { TaskCompletionChart } from "@/components/dashboard/task-completion-chart";
import { WeeklyProductivityChart } from "@/components/dashboard/weekly-productivity-chart";
import { ProjectProgress } from "@/components/dashboard/project-progress";
import { UpcomingDeadlines } from "@/components/dashboard/upcoming-deadlines";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { TeamProductivity } from "@/components/dashboard/team-productivity";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);

  if (!active) {
    // getActiveWorkspace provisions a default workspace, so this is a safety
    // net rather than an expected state.
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <EmptyState
          icon={Building2}
          title="Create a workspace to get started"
          description="You are not a member of any workspace yet. Set one up to start collaborating with your team."
          action={
            <Link href="/workspaces" className={buttonStyles("primary", "sm")}>
              Go to workspaces
            </Link>
          }
        />
      </div>
    );
  }

  const workspaceId = active.workspace.id;

  // Generate deadline/overdue notifications before reading any data so the
  // bell count and feed are current on this load (idempotent per task/day).
  sweepDeadlineNotifications(workspaceId);

  const stats = getWorkspaceStats(workspaceId);
  const statusCounts = getTaskCompletionByStatus(workspaceId);
  const weekly = getWeeklyProductivity(workspaceId);
  const projects = getProjectProgress(workspaceId);
  const deadlines = getUpcomingDeadlines(workspaceId);
  const team = getTeamProductivity(workspaceId);
  const canViewActivity = can(active.role, "activity.view");
  const activity = canViewActivity ? getRecentActivity(workspaceId) : [];

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <div>
      {/* Welcome header — mirrors PageHeader's layout, with the workspace and
          role badges alongside the date (PageHeader.subtitle is string-only). */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Welcome back, {firstName}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="text-sm text-slate-500">{format(new Date(), "EEEE, MMMM d")}</p>
            <Badge className="max-w-[14rem] truncate border-slate-200 bg-slate-100 text-slate-600">
              {active.workspace.name}
            </Badge>
            <Badge className="border-brand-200 bg-brand-50 text-brand-700">
              {ROLE_LABEL[active.role]}
            </Badge>
          </div>
        </div>
        {can(active.role, "analytics.view") && (
          <Link href="/analytics" className={buttonStyles("secondary", "sm")}>
            <BarChart3 className="h-3.5 w-3.5" />
            View analytics
          </Link>
        )}
      </div>

      <div className="space-y-6">
        <StatCards stats={stats} />

        <div className="grid gap-4 lg:grid-cols-2">
          <TaskCompletionChart counts={statusCounts} />
          <WeeklyProductivityChart data={weekly} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <ProjectProgress projects={projects} />
          <UpcomingDeadlines items={deadlines} />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {canViewActivity ? (
            <RecentActivity items={activity} />
          ) : (
            <Card className="h-full">
              <CardHeader
                title="Recent activity"
                subtitle="Latest changes in this workspace"
              />
              <CardBody>
                <p className="py-8 text-center text-sm text-slate-400">
                  The workspace activity feed is available to owners and managers.
                </p>
              </CardBody>
            </Card>
          )}
          {team.length > 0 && <TeamProductivity members={team} />}
        </div>
      </div>
    </div>
  );
}
