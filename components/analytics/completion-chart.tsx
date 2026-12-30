"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

/**
 * Completion chart — per-member completion rate (%) as vertical bars, with the
 * completed/assigned count labelled on each bar. Members with no assigned
 * tasks show 0% with a 0/0 label.
 */

export interface CompletionDatum {
  name: string;
  /** 0-100, already rounded server-side; null completion rates become 0 with a 0/0 label. */
  completionRate: number;
  /** "completed/assigned" label rendered above each bar. */
  label: string;
  completed: number;
  assigned: number;
  inProgress: number;
}

export function CompletionChart({ data }: { data: CompletionDatum[] }) {
  return (
    <Card className="h-full">
      <CardHeader
        title="Completion rate"
        subtitle="Completed ÷ assigned tasks per member — count labels show completed / assigned"
      />
      <CardBody>
        <div
          style={{ height: Math.max(220, data.length * 44 + 48) }}
          className="w-full"
          role="img"
          aria-label="Bar chart of completion rate per member"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 24, right: 8, bottom: 8, left: -8 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="name"
                interval={0}
                tick={{ fontSize: 11, fill: "#334155" }}
                axisLine={{ stroke: "#e2e8f0" }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 100]}
                allowDecimals={false}
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Completion rate (%)",
                  angle: -90,
                  position: "insideLeft",
                  offset: 16,
                  fontSize: 10,
                  fill: "#94a3b8",
                }}
              />
              <Tooltip cursor={{ fill: "rgba(148, 163, 184, 0.08)" }} />
              <Bar
                dataKey="completionRate"
                name="Completion rate"
                fill="#4f46e5"
                radius={[4, 4, 0, 0]}
                barSize={32}
              >
                <LabelList
                  dataKey="label"
                  position="top"
                  style={{ fontSize: 11, fill: "#475569" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Completion depends heavily on workload mix and task difficulty; never read it alone as
          effort.
        </p>
      </CardBody>
    </Card>
  );
}
