"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TASK_STATUSES, TASK_STATUS_LABEL } from "@/lib/constants";
import type { StatusCounts } from "@/lib/dashboard";
import type { TaskStatus } from "@/types";

/** Slice colors mirror the TASK_STATUS_CLASS badge palette. */
const STATUS_COLORS: Record<TaskStatus, string> = {
  BACKLOG: "#94a3b8",
  TODO: "#0284c7",
  IN_PROGRESS: "#4f46e5",
  IN_REVIEW: "#d97706",
  COMPLETED: "#059669",
};

/**
 * Donut chart of task counts by status with the workspace total in the
 * center and a count legend underneath. Presentational only — all data
 * arrives via props from the dashboard server component.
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
      <CardHeader title="Tasks by status" subtitle="Current breakdown in this workspace" />
      <CardBody>
        {total === 0 ? (
          <div className="flex h-[272px] items-center justify-center px-6 text-center text-sm text-slate-400">
            No tasks yet. Once your team starts creating tasks, their status
            breakdown will appear here.
          </div>
        ) : (
          <>
            <div className="relative h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="88%"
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
                <span className="text-2xl font-semibold tracking-tight text-slate-900">
                  {total}
                </span>
                <span className="text-xs text-slate-400">total tasks</span>
              </div>
            </div>
            <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              {data.map((d) => (
                <li
                  key={d.name}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: d.color }}
                    aria-hidden
                  />
                  <span className="font-medium text-slate-600">{d.name}</span>
                  <span aria-hidden>·</span>
                  <span>{d.value}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardBody>
    </Card>
  );
}
