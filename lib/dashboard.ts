import { getDb } from "@/server/db";
import { pct, todayISO } from "@/lib/utils";
import { format, parseISO, startOfWeek } from "date-fns";
import type { ProjectPriority, ProjectStatus, TaskStatus } from "@/types";

/**
 * Dashboard data layer — pure read-side SQL aggregates, all scoped by
 * workspace_id. Consumed exclusively by the dashboard server component.
 *
 * Timestamp conventions (see server/db/schema.sql):
 * - created_at / updated_at / completed_at are full ISO-8601 UTC strings
 *   ("YYYY-MM-DDTHH:MM:SS.sssZ").
 * - due_date / end_date are day-precision ISO strings ("YYYY-MM-DD"), so day
 *   comparisons use `substr(col, 1, 10)` which is correct for both formats.
 */

export interface WorkspaceStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  pendingTasks: number;
  overdueTasks: number;
  completedThisWeek: number;
}

/** Counts per task status — every key is always present (zero-filled). */
export type StatusCounts = Record<TaskStatus, number>;

export interface DailyCompletion {
  /** "YYYY-MM-DD" */
  date: string;
  /** "MMM d" — short axis label */
  label: string;
  completed: number;
}

export interface ProjectProgressItem {
  id: string;
  name: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  total: number;
  completed: number;
  /** completed / total, rounded; 0 when total is 0 */
  progressPct: number;
  endDate: string | null;
}

export interface ActivityItem {
  id: string;
  action: string;
  entityLabel: string;
  entityType: string;
  actorName: string | null;
  actorColor: string | null;
  createdAt: string;
}

export interface UpcomingDeadline {
  id: string;
  title: string;
  dueDate: string;
  projectName: string;
  assigneeName: string | null;
  assigneeColor: string | null;
  overdue: boolean;
}

export interface TeamMemberProductivity {
  userId: string;
  name: string;
  color: string;
  completedThisWeek: number;
  assignedActive: number;
}

/** Start of the current ISO week (Monday, local time) as a UTC ISO instant. */
function isoWeekStart(): string {
  return startOfWeek(new Date(), { weekStartsOn: 1 }).toISOString();
}

/** Day-precision ISO string arithmetic in UTC (no DST edge cases). */
function addDaysISO(day: string, delta: number): string {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() + delta * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/**
 * Headline counters for the stat cards.
 * Positional params in SQL order: ws, ws, ws, ws, ws, today, ws, weekStart.
 */
export function getWorkspaceStats(workspaceId: string): WorkspaceStats {
  const row = getDb()
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM projects
           WHERE workspace_id = ?) AS totalProjects,
         (SELECT COUNT(*) FROM projects
           WHERE workspace_id = ? AND status = 'ACTIVE') AS activeProjects,
         (SELECT COUNT(*) FROM projects
           WHERE workspace_id = ? AND status = 'COMPLETED') AS completedProjects,
         (SELECT COUNT(*) FROM tasks
           WHERE workspace_id = ? AND status != 'COMPLETED') AS pendingTasks,
         (SELECT COUNT(*) FROM tasks
           WHERE workspace_id = ? AND status != 'COMPLETED'
             AND due_date IS NOT NULL AND substr(due_date, 1, 10) < ?) AS overdueTasks,
         (SELECT COUNT(*) FROM tasks
           WHERE workspace_id = ? AND completed_at IS NOT NULL
             AND completed_at >= ?) AS completedThisWeek`
    )
    .get(
      workspaceId,
      workspaceId,
      workspaceId,
      workspaceId,
      workspaceId,
      todayISO(),
      workspaceId,
      isoWeekStart()
    ) as WorkspaceStats | undefined;
  return (
    row ?? {
      totalProjects: 0,
      activeProjects: 0,
      completedProjects: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      completedThisWeek: 0,
    }
  );
}

/** Task counts grouped by status (all five statuses, zero-filled). */
export function getTaskCompletionByStatus(workspaceId: string): StatusCounts {
  const rows = getDb()
    .prepare(
      `SELECT status, COUNT(*) AS count
       FROM tasks
       WHERE workspace_id = ?
       GROUP BY status`
    )
    .all(workspaceId) as Array<{ status: TaskStatus; count: number }>;
  const counts: StatusCounts = {
    BACKLOG: 0,
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    COMPLETED: 0,
  };
  for (const r of rows) counts[r.status] = r.count;
  return counts;
}

/**
 * Per-day completed counts for the last `days` days (inclusive of today),
 * zero-filled so the chart always has a contiguous series.
 */
export function getWeeklyProductivity(
  workspaceId: string,
  days = 14
): DailyCompletion[] {
  const today = todayISO();
  const start = addDaysISO(today, -(days - 1));
  const rows = getDb()
    .prepare(
      `SELECT substr(completed_at, 1, 10) AS day, COUNT(*) AS completed
       FROM tasks
       WHERE workspace_id = ? AND completed_at IS NOT NULL
         AND substr(completed_at, 1, 10) >= ?
       GROUP BY substr(completed_at, 1, 10)`
    )
    .all(workspaceId, start) as Array<{ day: string; completed: number }>;
  const byDay = new Map(rows.map((r) => [r.day, r.completed]));

  const series: DailyCompletion[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDaysISO(today, -i);
    series.push({
      date,
      label: format(parseISO(date), "MMM d"),
      completed: byDay.get(date) ?? 0,
    });
  }
  return series;
}

/** Top 6 non-archived projects by recency, with completion ratios. */
export function getProjectProgress(workspaceId: string): ProjectProgressItem[] {
  const rows = getDb()
    .prepare(
      `SELECT p.id, p.name, p.status, p.priority, p.end_date,
              COUNT(t.id) AS total,
              COALESCE(SUM(CASE WHEN t.status = 'COMPLETED' THEN 1 ELSE 0 END), 0) AS completed
       FROM projects p
       LEFT JOIN tasks t
              ON t.project_id = p.id
             AND t.workspace_id = p.workspace_id
       WHERE p.workspace_id = ? AND p.status != 'ARCHIVED'
       GROUP BY p.id, p.name, p.status, p.priority, p.end_date, p.updated_at
       ORDER BY p.updated_at DESC
       LIMIT 6`
    )
    .all(workspaceId) as Array<{
    id: string;
    name: string;
    status: ProjectStatus;
    priority: ProjectPriority;
    end_date: string | null;
    total: number;
    completed: number;
  }>;
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    priority: r.priority,
    total: r.total,
    completed: r.completed,
    progressPct: pct(r.completed, r.total),
    endDate: r.end_date,
  }));
}

/** Latest workspace activity with actor names (actor may be deleted → null). */
export function getRecentActivity(
  workspaceId: string,
  limit = 10
): ActivityItem[] {
  const rows = getDb()
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_label, a.created_at,
              u.name AS actor_name, u.avatar_color AS actor_color
       FROM activity_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.workspace_id = ?
       ORDER BY a.created_at DESC
       LIMIT ?`
    )
    .all(workspaceId, limit) as Array<{
    id: string;
    action: string;
    entity_type: string;
    entity_label: string;
    created_at: string;
    actor_name: string | null;
    actor_color: string | null;
  }>;
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    entityType: r.entity_type,
    entityLabel: r.entity_label,
    actorName: r.actor_name,
    actorColor: r.actor_color,
    createdAt: r.created_at,
  }));
}

/**
 * Incomplete tasks due within the next 7 days (or already overdue),
 * soonest first. Overdue items surface first via the ascending sort.
 */
export function getUpcomingDeadlines(
  workspaceId: string,
  limit = 8
): UpcomingDeadline[] {
  const today = todayISO();
  const horizon = addDaysISO(today, 7);
  const rows = getDb()
    .prepare(
      `SELECT t.id, t.title, t.due_date, p.name AS project_name,
              u.name AS assignee_name, u.avatar_color AS assignee_color
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assignee_id
       WHERE t.workspace_id = ? AND t.status != 'COMPLETED'
         AND t.due_date IS NOT NULL AND substr(t.due_date, 1, 10) <= ?
       ORDER BY substr(t.due_date, 1, 10) ASC
       LIMIT ?`
    )
    .all(workspaceId, horizon, limit) as Array<{
    id: string;
    title: string;
    due_date: string;
    project_name: string;
    assignee_name: string | null;
    assignee_color: string | null;
  }>;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    dueDate: r.due_date,
    projectName: r.project_name,
    assigneeName: r.assignee_name,
    assigneeColor: r.assignee_color,
    overdue: r.due_date.slice(0, 10) < today,
  }));
}

/**
 * Weekly completion counts per workspace member (all roles included).
 * `assignedActive` counts tasks currently not COMPLETED.
 */
export function getTeamProductivity(
  workspaceId: string
): TeamMemberProductivity[] {
  const rows = getDb()
    .prepare(
      `SELECT m.user_id, u.name, u.avatar_color,
              COALESCE(SUM(CASE WHEN t.completed_at IS NOT NULL AND t.completed_at >= ?
                             THEN 1 ELSE 0 END), 0) AS completed_week,
              COALESCE(SUM(CASE WHEN t.status IS NOT NULL AND t.status != 'COMPLETED'
                             THEN 1 ELSE 0 END), 0) AS assigned_active
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN tasks t
              ON t.assignee_id = m.user_id
             AND t.workspace_id = m.workspace_id
       WHERE m.workspace_id = ?
       GROUP BY m.user_id, u.name, u.avatar_color
       ORDER BY completed_week DESC, u.name ASC`
    )
    .all(isoWeekStart(), workspaceId) as Array<{
    user_id: string;
    name: string;
    avatar_color: string;
    completed_week: number;
    assigned_active: number;
  }>;
  return rows.map((r) => ({
    userId: r.user_id,
    name: r.name,
    color: r.avatar_color,
    completedThisWeek: r.completed_week,
    assignedActive: r.assigned_active,
  }));
}
