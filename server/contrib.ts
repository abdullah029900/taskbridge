/**
 * Contribution Intelligence — metric engine.
 *
 * Design principles (enforced here and reflected in the UI):
 *  1. No composite "productivity score". Workload, completion, timeliness and
 *     peer feedback are reported as SEPARATE metrics.
 *  2. Every metric ships with its methodology string.
 *  3. Small peer-feedback samples are flagged, not averaged into silence.
 *  4. Metrics never become a definitive measure of a person's effort.
 *
 * Pure functions only — unit tested in tests/contribution.test.ts.
 */

import type { FeedbackDimension } from "@/types";
import { FEEDBACK_DIMENSIONS } from "@/lib/constants";

export interface TaskLike {
  assignee_id: string | null;
  status: string;
  due_date: string | null;
  start_date: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  completed_at: string | null;
  created_at: string;
}

export interface FeedbackLike {
  to_user_id: string;
  dimension: string;
  rating: number;
}

export interface MemberTaskMetrics {
  assigned: number;
  completed: number;
  overdue: number;
  inProgress: number;
  onTimeCompleted: number;
  lateCompleted: number;
  /** 0..1, or null when no completed task had a due date (never treated as failure) */
  onTimeRate: number | null;
  /** hours from start (or creation) to completion, averaged over completed tasks */
  avgCycleHours: number | null;
  /** average hours past the due date, over tasks completed late */
  avgLatenessHours: number | null;
  estimatedHours: number;
  actualHours: number;
}

function ts(value: string | null): number | null {
  if (!value) return null;
  // Date-only values mean "by the end of that day" — consistent with the
  // UI's dueState helper, so a task completed at 10:00 on its due date is
  // on time, not late.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999Z` : value;
  const t = Date.parse(normalized);
  return Number.isNaN(t) ? null : t;
}

export function computeMemberTaskMetrics(
  tasks: TaskLike[],
  now: Date = new Date()
): MemberTaskMetrics {
  let completed = 0;
  let overdue = 0;
  let inProgress = 0;
  let onTime = 0;
  let late = 0;
  let withDue = 0;
  let cycleSum = 0;
  let cycleCount = 0;
  let latenessSum = 0;
  let estimatedHours = 0;
  let actualHours = 0;

  for (const t of tasks) {
    if (!t.assignee_id) continue;
    estimatedHours += t.estimated_hours ?? 0;
    actualHours += t.actual_hours ?? 0;

    const isCompleted = t.status === "COMPLETED";
    const dueTs = ts(t.due_date);

    if (!isCompleted) {
      if (dueTs !== null && dueTs < now.getTime()) overdue++;
      if (t.status === "IN_PROGRESS") inProgress++;
      continue;
    }
    completed++;

    const completedTs = ts(t.completed_at);
    const startTs = ts(t.start_date) ?? ts(t.created_at);
    if (completedTs !== null && startTs !== null) {
      cycleSum += Math.max(0, (completedTs - startTs) / 3_600_000);
      cycleCount++;
    }

    if (dueTs !== null) {
      withDue++;
      if (completedTs !== null && completedTs <= dueTs) onTime++;
      else if (completedTs !== null) {
        late++;
        latenessSum += Math.max(0, (completedTs - dueTs) / 3_600_000);
      }
    }
  }

  return {
    assigned: tasks.filter((t) => t.assignee_id).length,
    completed,
    overdue,
    inProgress,
    onTimeCompleted: onTime,
    lateCompleted: late,
    onTimeRate: withDue > 0 ? onTime / withDue : null,
    avgCycleHours: cycleCount > 0 ? cycleSum / cycleCount : null,
    avgLatenessHours: late > 0 ? latenessSum / late : null,
    estimatedHours,
    actualHours,
  };
}

export interface WorkloadShare {
  taskSharePct: number;
  hoursSharePct: number;
}

export function computeWorkloadShare(
  member: { assigned: number; estimatedHours: number },
  team: { assigned: number; estimatedHours: number }
): WorkloadShare {
  return {
    taskSharePct: team.assigned > 0 ? Math.round((member.assigned / team.assigned) * 100) : 0,
    hoursSharePct:
      team.estimatedHours > 0
        ? Math.round((member.estimatedHours / team.estimatedHours) * 100)
        : 0,
  };
}

export interface DimensionStat {
  avg: number;
  count: number;
}

export interface FeedbackStats {
  avg: number | null;
  count: number;
  byDimension: Record<FeedbackDimension, DimensionStat>;
  /** true when fewer than 3 ratings — UI must show a "small sample" flag */
  lowSample: boolean;
}

export function computeFeedbackStats(feedbacks: FeedbackLike[]): FeedbackStats {
  const byDimension = Object.fromEntries(
    FEEDBACK_DIMENSIONS.map((d) => [d, { avg: 0, count: 0 }])
  ) as Record<FeedbackDimension, DimensionStat>;

  let sum = 0;
  for (const f of feedbacks) {
    if (!(f.dimension in byDimension)) continue;
    const bucket = byDimension[f.dimension as FeedbackDimension];
    bucket.avg += f.rating;
    bucket.count++;
    sum += f.rating;
  }
  for (const d of FEEDBACK_DIMENSIONS) {
    const b = byDimension[d];
    b.avg = b.count > 0 ? Math.round((b.avg / b.count) * 10) / 10 : 0;
  }
  return {
    avg: feedbacks.length > 0 ? Math.round((sum / feedbacks.length) * 10) / 10 : null,
    count: feedbacks.length,
    byDimension,
    lowSample: feedbacks.length < 3,
  };
}

export interface MemberContribution {
  workload: {
    assignedTasks: number;
    estimatedHours: number;
    taskSharePct: number;
    hoursSharePct: number;
  };
  completion: {
    completed: number;
    inProgress: number;
    completionRate: number | null;
  };
  timeliness: {
    onTimeRate: number | null;
    overdue: number;
    avgCycleHours: number | null;
    avgLatenessHours: number | null;
  };
  feedback: FeedbackStats;
}

export interface ContributionReport {
  members: Record<string, MemberContribution>;
  teamTotals: { assigned: number; estimatedHours: number; completed: number };
  generatedAt: string;
}

/**
 * Build the full per-member report for one workspace from already-fetched
 * rows (workspace-scoped). Members with zero assignments still appear so the
 * report never silently drops people.
 */
export function buildContributionReport(
  members: Array<{ userId: string }>,
  tasks: TaskLike[],
  feedbacks: FeedbackLike[],
  now: Date = new Date()
): ContributionReport {
  const teamTasks = tasks.filter((t) => t.assignee_id);
  const teamTotals = {
    assigned: teamTasks.length,
    estimatedHours: teamTasks.reduce((s, t) => s + (t.estimated_hours ?? 0), 0),
    completed: teamTasks.filter((t) => t.status === "COMPLETED").length,
  };

  const out: Record<string, MemberContribution> = {};
  for (const m of members) {
    const mine = tasks.filter((t) => t.assignee_id === m.userId);
    const metrics = computeMemberTaskMetrics(mine, now);
    const share = computeWorkloadShare(
      { assigned: metrics.assigned, estimatedHours: metrics.estimatedHours },
      teamTotals
    );
    out[m.userId] = {
      workload: {
        assignedTasks: metrics.assigned,
        estimatedHours: Math.round(metrics.estimatedHours * 10) / 10,
        taskSharePct: share.taskSharePct,
        hoursSharePct: share.hoursSharePct,
      },
      completion: {
        completed: metrics.completed,
        inProgress: metrics.inProgress,
        completionRate: metrics.assigned > 0 ? metrics.completed / metrics.assigned : null,
      },
      timeliness: {
        onTimeRate: metrics.onTimeRate,
        overdue: metrics.overdue,
        avgCycleHours:
          metrics.avgCycleHours !== null
            ? Math.round(metrics.avgCycleHours * 10) / 10
            : null,
        avgLatenessHours:
          metrics.avgLatenessHours !== null
            ? Math.round(metrics.avgLatenessHours * 10) / 10
            : null,
      },
      feedback: computeFeedbackStats(
        feedbacks.filter((f) => f.to_user_id === m.userId)
      ),
    };
  }

  return { members: out, teamTotals, generatedAt: now.toISOString() };
}
