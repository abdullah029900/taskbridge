import {
  AlarmClock,
  CheckCircle2,
  CircleDot,
  FolderKanban,
  ListTodo,
  TrendingUp,
} from "lucide-react";
import { StatCard } from "@/components/shared/stat-card";
import type { WorkspaceStats } from "@/lib/dashboard";

/** Headline metric cards for the dashboard — all values from lib/dashboard. */
export function StatCards({ stats }: { stats: WorkspaceStats }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard
        label="Total projects"
        value={stats.totalProjects}
        icon={FolderKanban}
        href="/projects"
        hint="across all statuses"
      />
      <StatCard
        label="Active projects"
        value={stats.activeProjects}
        icon={CircleDot}
        tone="brand"
      />
      <StatCard
        label="Completed projects"
        value={stats.completedProjects}
        icon={CheckCircle2}
        tone="success"
      />
      <StatCard
        label="Pending tasks"
        value={stats.pendingTasks}
        icon={ListTodo}
        href="/tasks"
        hint="not completed"
      />
      <StatCard
        label="Overdue tasks"
        value={stats.overdueTasks}
        icon={AlarmClock}
        tone="danger"
        hint="past their due date"
      />
      <StatCard
        label="Completed this week"
        value={stats.completedThisWeek}
        icon={TrendingUp}
        tone="success"
        hint="since Monday"
      />
    </div>
  );
}
