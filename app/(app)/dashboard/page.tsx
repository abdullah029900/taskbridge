import Link from "next/link";
import { format } from "date-fns";
import { BarChart3, Building2 } from "lucide-react";
import type { Metadata } from "next";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { sweepDeadlineNotifications } from "@/server/notify";
import { can } from "@/server/authz";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import {
  getProjectProgress,
  getRecentActivity,
  getTaskCompletionByStatus,
  getTeamProductivity,
  getUpcomingDeadlines,
  getWeeklyProductivity,
  getWorkspaceStats,
} from "@/lib/dashboard";
import { DashboardGreeting, StatCards } from "@/components/dashboard/stat-cards";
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

  // Computed on the server (and passed as props to the client greeting) so
  // server and client markup always match, regardless of timezone.
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLine = format(now, "EEEE, MMM d, yyyy");

  return (
    <div className="flex flex-col gap-6">
      {/* Welcome section — greeting + date · workspace, actions on the right */}
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <DashboardGreeting
          greeting={greeting}
          firstName={firstName}
          dateLine={dateLine}
          workspaceName={active.workspace.name}
        />
        {can(active.role, "analytics.view") && (
          <Link href="/analytics" className={buttonStyles("secondary", "sm")}>
            <BarChart3 className="h-4 w-4" aria-hidden />
            View analytics
          </Link>
        )}
      </section>

      {/* KPI cards */}
      <StatCards stats={stats} />

      {/* Productivity analytics: donut (5) + 14-day trend (7) */}
      <section
        aria-label="Productivity analytics"
        className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-5">
          <TaskCompletionChart counts={statusCounts} />
        </div>
        <div className="lg:col-span-7">
          <WeeklyProductivityChart data={weekly} />
        </div>
      </section>

      {/* Bottom row: project progress, deadlines, activity */}
      <section className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
        <ProjectProgress projects={projects} />
        <UpcomingDeadlines items={deadlines} />
        {canViewActivity ? (
          <RecentActivity items={activity} />
        ) : (
          <Card className="h-full">
            <CardHeader
              title="Recent activity"
              subtitle="Latest changes in this workspace"
            />
            <CardBody>
              <p className="py-8 text-center text-[13px] text-slate-400">
                The workspace activity feed is available to owners and managers.
              </p>
            </CardBody>
          </Card>
        )}
      </section>

      {/* Team completions this week (full-width grid card) */}
      {team.length > 0 && <TeamProductivity members={team} />}
    </div>
  );
}
