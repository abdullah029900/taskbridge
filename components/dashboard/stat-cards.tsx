"use client";

import { AlertTriangle, CheckCircle2, Folder, ListTodo } from "lucide-react";
import { StatCard } from "@/components/shared/stat-card";
import type { WorkspaceStats } from "@/lib/dashboard";

/**
 * Dashboard greeting. Lives in a client file so the server page can import it
 * across the client boundary; the greeting text and date line are computed
 * server-side and passed as props, so server and client markup always match
 * during hydration.
 */
export function DashboardGreeting({
  greeting,
  firstName,
  dateLine,
  workspaceName,
}: {
  greeting: string;
  firstName: string;
  dateLine: string;
  workspaceName: string;
}) {
  return (
    <div className="min-w-0">
      <h1 className="text-[26px] font-bold leading-8 tracking-[-0.02em] text-balance text-slate-900 sm:text-[28px] sm:leading-9">
        {greeting}, {firstName}
      </h1>
      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-slate-500">
        <span className="tabular-nums">{dateLine}</span>
        <span aria-hidden>·</span>
        <span className="max-w-[16rem] truncate">{workspaceName}</span>
      </p>
    </div>
  );
}

/**
 * Headline metric cards — the four KPIs from the design spec. All values come
 * from lib/dashboard (real SQL aggregates); no derived deltas are fabricated.
 */
export function StatCards({ stats }: { stats: WorkspaceStats }) {
  return (
    <section
      aria-label="Workspace statistics"
      className="grid grid-cols-2 gap-4 xl:grid-cols-4"
    >
      <StatCard
        label="Total projects"
        value={stats.totalProjects}
        icon={Folder}
        tone="brand"
        href="/projects"
        hint="across all statuses"
      />
      <StatCard
        label="Pending tasks"
        value={stats.pendingTasks}
        icon={ListTodo}
        tone="brand"
        href="/tasks"
        hint="not completed"
      />
      <StatCard
        label="Overdue tasks"
        value={stats.overdueTasks}
        icon={AlertTriangle}
        tone="danger"
        hint="past their due date"
      />
      <StatCard
        label="Completed this week"
        value={stats.completedThisWeek}
        icon={CheckCircle2}
        tone="success"
        hint="since Monday"
      />
    </section>
  );
}
