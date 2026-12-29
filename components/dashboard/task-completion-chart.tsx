"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TASK_STATUSES, TASK_STATUS_LABEL } from "@/lib/constants";
import type { StatusCounts } from "@/lib/dashboard";
import type { TaskStatus } from "@/types";

/**
 * Slice colors follow the status series palette (status-backlog, -todo,
 * -progress, -review, -completed) from the design tokens.
 */
const STATUS_COLORS: Record<TaskStatus, string> = {
  BACKLOG: "#94a3b8",
  TODO: "#64748b",
  IN_PROGRESS: "#2563eb",
  IN_REVIEW: "#d97706",
  COMPLETED: "#16a34a",
};

/**
 * Donut chart of task counts by status with the workspace total in the
 * center and a dot + count (percent) legend at the right. Presentational
 * only — all data arrives via props from the dashboard server component.
 */
export function TaskCompletionChart({ counts }: { counts: StatusCounts }) {
  const total = TASK_STATUSES.reduce((sum, status) => sum + counts[status], 0);
  const data = TASK_STATUSES.map((status) => ({
    name: TASK_STATUS_LABEL[status],
    value: counts[status],
    color: STATUS_COLORS[status],
  }));
  const slices = data.filter((d) => d.value > 0);

  return (
    <Card className="h-full">
      <CardHeader
        title="Task completion distribution"
        subtitle="Current breakdown in this workspace"
      />
      <CardBody>
        {total === 0 ? (
          <div className="flex h-[200px] items-center justify-center px-6 text-center text-sm text-slate-400">
            No tasks yet. Once your team starts creating tasks, their status
            breakdown will appear here.
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
            {/* Donut with the workspace total in the center */}
            <div className="relative h-[200px] w-[200px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="60%"
                    outerRadius="85%"
                    paddingAngle={2}
                    stroke="#ffffff"
                    strokeWidth={2}
                  >
                    {slices.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[22px] font-bold tabular-nums tracking-tight text-slate-900">
                  {total}
                </span>
                <span className="text-[11px] text-slate-400">total</span>
              </div>
            </div>

            {/* Legend: dot + label + count (percent) */}
            <ul className="w-full flex-1 space-y-2.5">
              {data.map((d) => {
                const share = total ? Math.round((d.value / total) * 100) : 0;
                return (
                  <li
                    key={d.name}
                    className="flex items-center justify-between gap-3 text-[13px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: d.color }}
                        aria-hidden
                      />
                      <span className="truncate text-secondary">{d.name}</span>
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-slate-700">
                      {d.value}{" "}
                      <span className="font-normal text-slate-400">({share}%)</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
