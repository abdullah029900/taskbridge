"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { fmtDate } from "@/lib/utils";
import type { DailyCompletion } from "@/lib/dashboard";

/**
 * Daily completed-task counts as a soft indigo area chart. Presentational
 * only — the series (zero-filled by lib/dashboard) arrives via props.
 */
export function WeeklyProductivityChart({ data }: { data: DailyCompletion[] }) {
  const total = data.reduce((sum, d) => sum + d.completed, 0);
  const avgPerDay = data.length ? total / data.length : 0;

  return (
    <Card className="h-full">
      <CardHeader
        title="Productivity trend"
        subtitle={`Completed tasks per day over the last ${data.length} days`}
        actions={
          total > 0 ? (
            <Badge tone="brand" className="tabular-nums">
              Avg {avgPerDay.toFixed(1)} / day
            </Badge>
          ) : undefined
        }
      />
      <CardBody>
        {total === 0 ? (
          <div className="flex h-[240px] items-center justify-center px-6 text-center text-sm text-slate-400">
            No tasks completed in the last {data.length} days.
          </div>
        ) : (
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                  angle={-45}
                  textAnchor="end"
                  height={46}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  width={32}
                />
                <Tooltip
                  cursor={{ stroke: "#cbd5e1" }}
                  contentStyle={{ borderRadius: 8 }}
                  formatter={(value) => [value, "Completed"]}
                  labelFormatter={(_, payload) => {
                    const point = payload?.[0]?.payload as
                      | DailyCompletion
                      | undefined;
                    return point?.date ? fmtDate(point.date) : null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fill="rgba(79,70,229,0.08)"
                  dot={false}
                  activeDot={{ r: 3 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
