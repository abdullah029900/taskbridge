"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { fmtDate } from "@/lib/utils";
import type { DailyCompletion } from "@/lib/dashboard";

/**
 * Daily completed-task counts as a bar chart. Presentational only — the
 * series (zero-filled by lib/dashboard) arrives via props.
 */
export function WeeklyProductivityChart({ data }: { data: DailyCompletion[] }) {
  const total = data.reduce((sum, d) => sum + d.completed, 0);

  return (
    <Card className="h-full">
      <CardHeader
        title="Completed tasks"
        subtitle={`Last ${data.length} days · ${total} completed`}
      />
      <CardBody>
        {total === 0 ? (
          <div className="flex h-[272px] items-center justify-center px-6 text-center text-sm text-slate-400">
            No tasks completed in the last {data.length} days.
          </div>
        ) : (
          <div className="h-[272px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                  angle={-45}
                  textAnchor="end"
                  height={46}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  width={32}
                />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={{ borderRadius: 8 }}
                  formatter={(value) => [value, "Completed"]}
                  labelFormatter={(_, payload) => {
                    const point = payload?.[0]?.payload as
                      | DailyCompletion
                      | undefined;
                    return point?.date ? fmtDate(point.date) : null;
                  }}
                />
                <Bar
                  dataKey="completed"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
