/**
 * Contribution Intelligence: metric engine correctness — no composite score,
 * on-time null handling, small-sample flagging, workload shares.
 */
import { describe, it, expect } from "vitest";
import {
  computeMemberTaskMetrics,
  computeWorkloadShare,
  computeFeedbackStats,
  buildContributionReport,
  type TaskLike,
  type FeedbackLike,
} from "@/server/contrib";

const H = 3_600_000;
const now = new Date("2026-12-28T12:00:00.000Z");
const t = (base: string) => new Date(base).toISOString();

function task(partial: Partial<TaskLike> & { assignee_id: string | null }): TaskLike {
  return {
    status: "TODO",
    due_date: null,
    start_date: null,
    estimated_hours: null,
    actual_hours: null,
    completed_at: null,
    created_at: t("2026-11-01T00:00:00Z"),
    ...partial,
  };
}

describe("computeMemberTaskMetrics", () => {
  it("on-time rate is null when no completed task had a due date (never counted as failure)", () => {
    const m = computeMemberTaskMetrics([
      task({ assignee_id: "u1", status: "COMPLETED", completed_at: t("2026-12-20T10:00:00Z"), start_date: t("2026-12-19T10:00:00Z") }),
    ], now);
    expect(m.onTimeRate).toBeNull();
    expect(m.completed).toBe(1);
  });

  it("counts on-time vs late completions correctly", () => {
    const m = computeMemberTaskMetrics([
      task({ assignee_id: "u1", status: "COMPLETED", due_date: "2026-12-20", completed_at: t("2026-12-20T10:00:00Z") }),
      task({ assignee_id: "u1", status: "COMPLETED", due_date: "2026-12-21", completed_at: t("2026-12-25T00:00:00Z") }),
      task({ assignee_id: "u1", status: "COMPLETED", due_date: "2026-12-22", completed_at: t("2026-12-21T00:00:00Z") }),
      task({ assignee_id: "u1", status: "IN_PROGRESS", due_date: "2026-12-01" }), // overdue, not completed
    ], now);
    expect(m.completed).toBe(3);
    expect(m.onTimeCompleted).toBe(2);
    expect(m.lateCompleted).toBe(1);
    expect(m.onTimeRate).toBeCloseTo(2 / 3, 5);
    expect(m.overdue).toBe(1);
    expect(m.avgLatenessHours).not.toBeNull();
  });

  it("computes average cycle time from start to completion", () => {
    const m = computeMemberTaskMetrics([
      task({ assignee_id: "u1", status: "COMPLETED", start_date: t("2026-12-20T10:00:00Z"), completed_at: t("2026-12-21T10:00:00Z") }), // 24h
      task({ assignee_id: "u1", status: "COMPLETED", start_date: t("2026-12-25T10:00:00Z"), completed_at: t("2026-12-25T16:00:00Z") }), // 6h
    ], now);
    expect(m.avgCycleHours).toBeCloseTo(15, 5);
  });

  it("sums estimated vs actual hours and in-progress count", () => {
    const m = computeMemberTaskMetrics([
      task({ assignee_id: "u1", status: "IN_PROGRESS", estimated_hours: 8, actual_hours: 3 }),
      task({ assignee_id: "u1", status: "TODO", estimated_hours: 4 }),
      task({ assignee_id: null, status: "TODO", estimated_hours: 100 }), // unassigned ignored
    ], now);
    expect(m.assigned).toBe(2);
    expect(m.inProgress).toBe(1);
    expect(m.estimatedHours).toBe(12);
    expect(m.actualHours).toBe(3);
  });
});

describe("computeWorkloadShare", () => {
  it("shares of team totals, zero-safe", () => {
    expect(computeWorkloadShare({ assigned: 5, estimatedHours: 20 }, { assigned: 10, estimatedHours: 40 }))
      .toEqual({ taskSharePct: 50, hoursSharePct: 50 });
    expect(computeWorkloadShare({ assigned: 3, estimatedHours: 0 }, { assigned: 0, estimatedHours: 0 }))
      .toEqual({ taskSharePct: 0, hoursSharePct: 0 });
  });
});

describe("computeFeedbackStats", () => {
  it("averages overall and per dimension", () => {
    const stats = computeFeedbackStats([
      { to_user_id: "u1", dimension: "QUALITY", rating: 5 },
      { to_user_id: "u1", dimension: "QUALITY", rating: 3 },
      { to_user_id: "u1", dimension: "RELIABILITY", rating: 4 },
    ] as FeedbackLike[]);
    expect(stats.count).toBe(3);
    expect(stats.avg).toBeCloseTo(4, 5);
    expect(stats.byDimension.QUALITY.avg).toBe(4);
    expect(stats.byDimension.QUALITY.count).toBe(2);
    expect(stats.byDimension.RELIABILITY.avg).toBe(4);
    expect(stats.byDimension.COLLABORATION.count).toBe(0);
    expect(stats.lowSample).toBe(false);
  });

  it("flags small samples", () => {
    expect(computeFeedbackStats([{ to_user_id: "u", dimension: "QUALITY", rating: 4 }] as FeedbackLike[]).lowSample).toBe(true);
    expect(computeFeedbackStats([]).avg).toBeNull();
  });
});

describe("buildContributionReport", () => {
  const members = [{ userId: "a" }, { userId: "b" }, { userId: "idle" }];
  const tasks: TaskLike[] = [
    task({ assignee_id: "a", status: "COMPLETED", estimated_hours: 6, due_date: "2026-12-20", completed_at: t("2026-12-19T00:00:00Z") }),
    task({ assignee_id: "a", status: "TODO", estimated_hours: 2 }),
    task({ assignee_id: "b", status: "IN_PROGRESS", estimated_hours: 12 }),
  ];
  const feedbacks: FeedbackLike[] = [
    { to_user_id: "a", dimension: "QUALITY", rating: 5 },
    { to_user_id: "a", dimension: "COMMUNICATION", rating: 4 },
  ];

  const report = buildContributionReport(members, tasks, feedbacks, now);

  it("keeps the four metric groups separate (no composite score)", () => {
    const a = report.members.a;
    expect(Object.keys(a).sort()).toEqual(["completion", "feedback", "timeliness", "workload"]);
    expect(a.workload.taskSharePct).toBe(Math.round((2 / 3) * 100));
    expect(a.workload.hoursSharePct).toBe(Math.round((8 / 20) * 100));
    expect(a.completion.completionRate).toBeCloseTo(0.5, 5);
    expect(a.timeliness.onTimeRate).toBe(1);
    expect(a.feedback.avg).toBeCloseTo(4.5, 5);
    expect(a.feedback.lowSample).toBe(true);
  });

  it("includes members with zero work instead of dropping them", () => {
    const idle = report.members.idle;
    expect(idle.workload.assignedTasks).toBe(0);
    expect(idle.workload.taskSharePct).toBe(0);
    expect(idle.completion.completionRate).toBeNull();
    expect(idle.feedback.count).toBe(0);
  });

  it("team totals reflect assigned tasks only", () => {
    expect(report.teamTotals.assigned).toBe(3);
    expect(report.teamTotals.estimatedHours).toBe(20);
    expect(report.teamTotals.completed).toBe(1);
  });
});
