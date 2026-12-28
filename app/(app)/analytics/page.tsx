import Link from "next/link";
import { BarChart3, CheckCircle2, Clock, Info, SquareCheckBig, Users } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { getDb } from "@/server/db";
import { buildContributionReport, type TaskLike, type FeedbackLike } from "@/server/contrib";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardBody } from "@/components/ui/card";
import { buttonStyles } from "@/components/ui/button";
import { TeamWorkloadChart, type WorkloadDatum } from "@/components/analytics/team-workload-chart";
import { CompletionChart, type CompletionDatum } from "@/components/analytics/completion-chart";
import {
  ContributionDashboard,
  type DashboardMember,
} from "@/components/analytics/contribution-dashboard";
import { CONTRIBUTION_METHODOLOGY } from "@/lib/constants";
import { fmtDateTime, fmtHours } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";

/**
 * Contribution analytics — OWNER/MANAGER only (permission gate below).
 * All metrics come from buildContributionReport; the methodology callout and
 * per-group formula texts are always shown alongside the numbers.
 */

interface MemberRow {
  user_id: string;
  role: WorkspaceRole;
  name: string;
  avatar_color: string;
}

/** First name for chart axes; falls back to the full (truncated) name when first names collide. */
function chartNames(rows: Array<{ user_id: string; name: string }>): Map<string, string> {
  const firsts = new Map<string, string[]>();
  for (const r of rows) {
    const first = r.name.trim().split(/\s+/)[0] || r.name;
    const list = firsts.get(first) ?? [];
    list.push(r.user_id);
    firsts.set(first, list);
  }
  const out = new Map<string, string>();
  for (const r of rows) {
    const first = r.name.trim().split(/\s+/)[0] || r.name;
    out.set(r.user_id, firsts.get(first)!.length > 1 ? r.name : first);
  }
  return out;
}

export default async function AnalyticsPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) {
    return (
      <div>
        <PageHeader title="Contribution analytics" />
        <EmptyState
          icon={BarChart3}
          title="No workspace yet"
          description="Create a workspace first — analytics appear once your team starts working on tasks."
          action={
            <Link href="/workspaces" className={buttonStyles("primary", "md")}>
              Go to workspaces
            </Link>
          }
        />
      </div>
    );
  }

  const { workspace, role } = active;

  // Permission gate — do not query or leak any workspace data below this point.
  if (!can(role, "analytics.view")) {
    return (
      <div>
        <PageHeader title="Contribution analytics" />
        <EmptyState
          icon={BarChart3}
          title="Analytics is available to workspace owners and managers"
          description="Contribution analytics are reserved for workspace owners and project managers. Ask an owner to change your role if you need access."
        />
      </div>
    );
  }

  const db = getDb();
  const memberRows = db
    .prepare(
      `SELECT m.user_id, m.role, u.name, u.avatar_color
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.workspace_id = ?
       ORDER BY CASE m.role
                  WHEN 'OWNER' THEN 0 WHEN 'MANAGER' THEN 1 WHEN 'MEMBER' THEN 2 ELSE 3 END,
                u.name COLLATE NOCASE`
    )
    .all(workspace.id) as MemberRow[];

  const tasks = db
    .prepare(
      `SELECT assignee_id, status, due_date, start_date, estimated_hours, actual_hours, completed_at, created_at
       FROM tasks WHERE workspace_id = ?`
    )
    .all(workspace.id) as TaskLike[];

  const feedbacks = db
    .prepare(`SELECT to_user_id, dimension, rating FROM peer_feedback WHERE workspace_id = ?`)
    .all(workspace.id) as FeedbackLike[];

  const report = buildContributionReport(
    memberRows.map((r) => ({ userId: r.user_id })),
    tasks,
    feedbacks
  );

  const names = chartNames(memberRows);

  const workloadData: WorkloadDatum[] = memberRows
    .map((m) => {
      const c = report.members[m.user_id];
      return {
        name: names.get(m.user_id) ?? m.name,
        assigned: c?.workload.assignedTasks ?? 0,
        estimatedHours: c?.workload.estimatedHours ?? 0,
      };
    })
    .sort((a, b) => b.assigned - a.assigned || b.estimatedHours - a.estimatedHours);

  const completionData: CompletionDatum[] = memberRows
    .map((m) => {
      const c = report.members[m.user_id];
      return {
        name: names.get(m.user_id) ?? m.name,
        completionRate:
          c?.completion.completionRate == null ? 0 : Math.round(c.completion.completionRate * 100),
        label: `${c?.completion.completed ?? 0}/${c?.workload.assignedTasks ?? 0}`,
        completed: c?.completion.completed ?? 0,
        assigned: c?.workload.assignedTasks ?? 0,
        inProgress: c?.completion.inProgress ?? 0,
      };
    })
    .sort((a, b) => b.assigned - a.assigned);

  const dashboardMembers: DashboardMember[] = memberRows.map((m) => ({
    userId: m.user_id,
    name: m.name,
    role: m.role,
    avatarColor: m.avatar_color,
  }));

  const m = CONTRIBUTION_METHODOLOGY;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contribution analytics"
        subtitle={`${workspace.name} · generated ${fmtDateTime(report.generatedAt)}`}
      />

      {/* Methodology / disclaimer callout */}
      <Card className="border-amber-200 bg-amber-50">
        <CardBody className="flex gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-900">How to read these metrics</p>
            <p className="mt-1 text-sm leading-relaxed text-amber-800">{m.disclaimer}</p>
            <details className="mt-2">
              <summary className="cursor-pointer select-none text-xs font-medium text-amber-900 underline underline-offset-2">
                How each metric is calculated
              </summary>
              <ul className="mt-2 space-y-2">
                {(["workload", "completion", "timeliness", "feedback"] as const).map((key) => {
                  const group = m[key];
                  return (
                    <li key={key} className="text-xs leading-relaxed text-amber-800">
                      <span className="font-semibold">{group.title}:</span> {group.formula}.{" "}
                      <span className="text-amber-700">{group.note}</span>
                    </li>
                  );
                })}
              </ul>
            </details>
          </div>
        </CardBody>
      </Card>

      {tasks.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No task data yet"
          description="No task data yet — analytics populate as your team works on tasks."
        />
      ) : (
        <>
          {/* Team totals */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Assigned tasks"
              value={report.teamTotals.assigned}
              hint="Tasks with an assignee"
              icon={SquareCheckBig}
              tone="brand"
            />
            <StatCard
              label="Estimated hours"
              value={fmtHours(report.teamTotals.estimatedHours)}
              hint="Sum of estimates"
              icon={Clock}
            />
            <StatCard
              label="Completed"
              value={report.teamTotals.completed}
              hint="Completed assigned tasks"
              icon={CheckCircle2}
              tone="success"
            />
            <StatCard
              label="Members"
              value={memberRows.length}
              hint="Workspace members"
              icon={Users}
            />
          </div>

          {/* Team charts */}
          <div className="grid gap-4 lg:grid-cols-2">
            <TeamWorkloadChart data={workloadData} />
            <CompletionChart data={completionData} />
          </div>

          {/* Per-member contribution */}
          <section aria-labelledby="per-member-heading">
            <div className="mb-3">
              <h2 id="per-member-heading" className="text-sm font-semibold text-slate-900">
                Per-member contribution
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sorted by workload share. Every group shows the formula it is computed with.
              </p>
            </div>
            <ContributionDashboard members={dashboardMembers} report={report} />
          </section>
        </>
      )}
    </div>
  );
}
