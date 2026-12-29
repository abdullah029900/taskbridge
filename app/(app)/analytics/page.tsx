import Link from "next/link";
import { BarChart3, Briefcase, CircleCheckBig, Info, Star, Timer } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { getDb } from "@/server/db";
import { buildContributionReport, type TaskLike, type FeedbackLike } from "@/server/contrib";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { CONTRIBUTION_METHODOLOGY } from "@/lib/constants";
import { fmtDateTime, fmtHours } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";

/**
 * Contribution Intelligence — OWNER/MANAGER only (permission gate below).
 * Four INDEPENDENT dimensions, each with team stat tiles, a member comparison
 * bar list and its methodology note — deliberately no composite score and no
 * ranking. All metrics come from buildContributionReport.
 */

interface MemberRow {
  user_id: string;
  role: WorkspaceRole;
  name: string;
  avatar_color: string;
}

interface MemberBar {
  userId: string;
  name: string;
  label: string;
  /** Bar width in percent (0-100). */
  width: number;
}

/** Methodology note block inside a dimension card. */
function MethodologyNote({
  formula,
  note,
}: {
  formula: string;
  note?: string;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-canvas p-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-secondary" aria-hidden />
      <p className="text-[13px] leading-snug text-secondary">
        <span className="font-medium text-slate-900">Methodology:</span> {formula}
        {note ? ` ${note}` : ""}
      </p>
    </div>
  );
}

function StatTile({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-border-subtle bg-canvas p-3">
      <span className="text-[13px] text-secondary">{label}</span>
      <span
        className={cn(
          "text-[22px] font-semibold leading-7 tracking-[-0.015em] tabular-nums",
          valueClass ?? "text-slate-900"
        )}
      >
        {value}
      </span>
    </div>
  );
}

function BarList({ bars, barClass }: { bars: MemberBar[]; barClass: string }) {
  if (bars.length === 0) {
    return <p className="py-2 text-[13px] text-slate-400">No members to compare yet.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {bars.map((bar) => (
        <div key={bar.userId} className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-slate-900">{bar.name}</span>
            <span className="shrink-0 text-xs font-medium tabular-nums text-secondary">
              {bar.label}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container">
            <div className={cn("h-full rounded-full", barClass)} style={{ width: `${bar.width}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function DimensionCard({
  index,
  title,
  subtitle,
  icon: Icon,
  tileClass,
  tag,
  tagClass,
  barClass,
  stats,
  barsLabel,
  bars,
  formula,
  note,
}: {
  index: number;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | undefined }>;
  tileClass: string;
  tag: string;
  tagClass: string;
  barClass: string;
  stats: React.ReactNode;
  barsLabel: string;
  bars: MemberBar[];
  formula: string;
  note?: string;
}) {
  return (
    <article className="flex h-full flex-col justify-between gap-4 rounded-xl border border-border-subtle bg-surface p-6 shadow-[var(--shadow-card)]">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                tileClass
              )}
            >
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <div className="flex flex-col">
              <h2 className="text-base font-semibold tracking-[-0.005em] text-slate-900">
                Dimension {index}: {title}
              </h2>
              <span className="text-[13px] text-secondary">{subtitle}</span>
            </div>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-1 text-xs font-medium",
              tagClass
            )}
          >
            {tag}
          </span>
        </div>

        {stats}

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-slate-900">{barsLabel}</span>
          <BarList bars={bars} barClass={barClass} />
        </div>
      </div>

      <MethodologyNote formula={formula} note={note} />
    </article>
  );
}

export default async function AnalyticsPage() {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) {
    return (
      <div>
        <PageHeader title="Contribution Intelligence" />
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
        <PageHeader title="Contribution Intelligence" />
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

  const m = CONTRIBUTION_METHODOLOGY;

  // Team totals for the Workload dimension tiles.
  const teamAssigned = report.teamTotals.assigned;
  const teamActive = Math.max(0, teamAssigned - report.teamTotals.completed);
  const teamCompletionRate =
    teamAssigned > 0 ? Math.round((report.teamTotals.completed / teamAssigned) * 100) : null;
  const ratedMembers = memberRows.filter((mem) => {
    const c = report.members[mem.user_id];
    return c && c.feedback.count > 0;
  });
  const teamFeedbackAvg =
    ratedMembers.length > 0
      ? ratedMembers.reduce((sum, mem) => sum + (report.members[mem.user_id].feedback.avg ?? 0), 0) /
        ratedMembers.length
      : null;
  const teamFeedbackCount = memberRows.reduce(
    (sum, mem) => sum + (report.members[mem.user_id]?.feedback.count ?? 0),
    0
  );

  const maxAssigned = Math.max(1, ...memberRows.map((mem) => report.members[mem.user_id]?.workload.assignedTasks ?? 0));
  const maxFeedbackCount = Math.max(1, ...memberRows.map((mem) => report.members[mem.user_id]?.feedback.count ?? 0));

  // Dimension 1: Workload — active vs assigned per member.
  const workloadBars: MemberBar[] = memberRows
    .map((mem) => {
      const c = report.members[mem.user_id];
      const assigned = c?.workload.assignedTasks ?? 0;
      const active2 = Math.max(0, assigned - (c?.completion.completed ?? 0));
      return {
        userId: mem.user_id,
        name: mem.name,
        label: `${active2} active / ${assigned} assigned`,
        width: Math.round((assigned / maxAssigned) * 100),
      };
    })
    .sort((a, b) => b.width - a.width);

  // Dimension 2: Completion rate per member.
  const completionBars: MemberBar[] = memberRows
    .map((mem) => {
      const c = report.members[mem.user_id];
      const completed = c?.completion.completed ?? 0;
      const assigned = c?.workload.assignedTasks ?? 0;
      const rate = assigned > 0 ? Math.round((completed / assigned) * 100) : null;
      return {
        userId: mem.user_id,
        name: mem.name,
        label: assigned > 0 ? `${completed} / ${assigned} (${rate}%)` : "no assigned tasks",
        width: rate ?? 0,
      };
    })
    .sort((a, b) => b.width - a.width);

  // Dimension 3: Timeliness — on-time completion rate per member.
  const timelinessBars: MemberBar[] = memberRows
    .map((mem) => {
      const c = report.members[mem.user_id];
      const rate =
        c && c.timeliness.onTimeRate !== null ? Math.round(c.timeliness.onTimeRate * 100) : null;
      return {
        userId: mem.user_id,
        name: mem.name,
        label:
          rate === null
            ? "no completed tasks with due dates"
            : `${rate}% on time · ${c.timeliness.overdue} overdue`,
        width: rate ?? 0,
      };
    })
    .sort((a, b) => b.width - a.width);

  // Dimension 4: Peer feedback — average rating per member.
  const feedbackBars: MemberBar[] = memberRows
    .map((mem) => {
      const c = report.members[mem.user_id];
      const avg = c?.feedback.avg ?? null;
      const count = c?.feedback.count ?? 0;
      return {
        userId: mem.user_id,
        name: mem.name,
        label: avg === null ? "no ratings" : `${avg.toFixed(1)} / 5 (${count})`,
        width: avg === null ? 0 : Math.round((avg / 5) * 100),
      };
    })
    .sort((a, b) => b.width - a.width);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Contribution Intelligence"
        subtitle={`${workspace.name} · generated ${fmtDateTime(report.generatedAt)}`}
      />

      {tasks.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No task data yet"
          description="No task data yet — analytics populate as your team works on tasks."
        />
      ) : (
        <section
          aria-label="Contribution dimensions"
          className="grid items-stretch gap-6 xl:grid-cols-2"
        >
          {/* Dimension 1: Workload */}
          <DimensionCard
            index={1}
            title="Workload"
            subtitle="Active task allocation & capacity balance"
            icon={Briefcase}
            tileClass="bg-primary-container text-primary"
            tag="Capacity"
            tagClass="bg-primary-container text-on-primary-container"
            barClass="bg-primary"
            stats={
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="Assigned tasks" value={teamAssigned} />
                <StatTile label="Active tasks" value={teamActive} valueClass="text-primary" />
              </div>
            }
            barsLabel="Member workload distribution"
            bars={workloadBars}
            formula={m.workload.formula}
            note={m.workload.note}
          />

          {/* Dimension 2: Completion rate */}
          <DimensionCard
            index={2}
            title="Completion Rate"
            subtitle="Finished deliverables vs. assigned scope"
            icon={CircleCheckBig}
            tileClass="bg-success-container text-success"
            tag="Throughput"
            tagClass="bg-success-container text-on-success-container"
            barClass="bg-success"
            stats={
              <div className="grid grid-cols-3 gap-3">
                <StatTile label="Completed" value={report.teamTotals.completed} />
                <StatTile label="Assigned" value={teamAssigned} />
                <StatTile
                  label="Rate"
                  value={teamCompletionRate === null ? "—" : `${teamCompletionRate}%`}
                  valueClass="text-success"
                />
              </div>
            }
            barsLabel="Member completion comparison"
            bars={completionBars}
            formula={m.completion.formula}
            note={m.completion.note}
          />

          {/* Dimension 3: Timeliness */}
          <DimensionCard
            index={3}
            title="Timeliness"
            subtitle="Deadlines met and latency of delivery"
            icon={Timer}
            tileClass="bg-info-container text-info"
            tag="Reliability"
            tagClass="bg-info-container text-on-info-container"
            barClass="bg-info"
            stats={
              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  label="Overdue (team)"
                  value={memberRows.reduce(
                    (sum, mem) => sum + (report.members[mem.user_id]?.timeliness.overdue ?? 0),
                    0
                  )}
                  valueClass="text-error"
                />
                <StatTile
                  label="Avg cycle time"
                  value={fmtHours(
                    memberRows
                      .map((mem) => report.members[mem.user_id]?.timeliness.avgCycleHours)
                      .filter((v): v is number => typeof v === "number")
                      .reduce((sum, v, _i, arr) => sum + v / arr.length, 0)
                  )}
                />
              </div>
            }
            barsLabel="Member timeliness comparison"
            bars={timelinessBars}
            formula={m.timeliness.formula}
            note={m.timeliness.note}
          />

          {/* Dimension 4: Peer feedback */}
          <DimensionCard
            index={4}
            title="Peer Feedback"
            subtitle="Transparent, attributed peer ratings"
            icon={Star}
            tileClass="bg-warning-container text-warning"
            tag="Culture"
            tagClass="bg-warning-container text-on-warning-container"
            barClass="bg-warning"
            stats={
              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  label="Average rating"
                  value={teamFeedbackAvg === null ? "—" : `${teamFeedbackAvg.toFixed(1)} / 5`}
                />
                <StatTile label="Ratings received" value={teamFeedbackCount} />
              </div>
            }
            barsLabel="Member rating comparison"
            bars={feedbackBars}
            formula={m.feedback.formula}
            note={m.feedback.note}
          />
        </section>
      )}
    </div>
  );
}
