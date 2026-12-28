"use client";

import { useState } from "react";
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
import { cn } from "@/lib/utils";

/**
 * Team workload chart — horizontal bars, one per member, with a toggle between
 * assigned tasks and estimated hours. Data is computed by
 * buildContributionReport on the server and passed in as plain props.
 */

export interface WorkloadDatum {
  name: string;
  assigned: number;
  estimatedHours: number;
}

type Mode = "tasks" | "hours";

export function TeamWorkloadChart({ data }: { data: WorkloadDatum[] }) {
  const [mode, setMode] = useState<Mode>("tasks");
  const activeKey: keyof Omit<WorkloadDatum, "name"> =
    mode === "tasks" ? "assigned" : "estimatedHours";
  const axisLabel = mode === "tasks" ? "Tasks assigned" : "Estimated hours";
  const barColor = mode === "tasks" ? "#4f46e5" : "#059669";

  return (
    <Card className="h-full">
      <CardHeader
        title="Team workload"
        subtitle={
          mode === "tasks"
            ? "Assigned tasks per member (share of the team total)"
            : "Estimated hours per member (share of the team total)"
        }
        actions={
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="Workload metric"
          >
            {(
              [
                ["tasks", "Tasks"],
                ["hours", "Hours"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  mode === value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      <CardBody>
        <div
          style={{ height: Math.max(220, data.length * 44 + 48) }}
          className="w-full"
          role="img"
          aria-label={`Bar chart of ${axisLabel.toLowerCase()} per member`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 44, bottom: 8, left: 4 }}
            >
              <CartesianGrid horizontal={false} stroke="#e2e8f0" />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={{ stroke: "#e2e8f0" }}
                tickLine={false}
                label={{
                  value: axisLabel,
                  position: "insideBottom",
                  offset: -4,
                  fontSize: 10,
                  fill: "#94a3b8",
                }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={96}
                tick={{ fontSize: 11, fill: "#334155" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip cursor={{ fill: "rgba(148, 163, 184, 0.08)" }} />
              <Bar
                dataKey={activeKey}
                name={axisLabel}
                fill={barColor}
                radius={[0, 4, 4, 0]}
                barSize={18}
              >
                <LabelList
                  dataKey={activeKey}
                  position="right"
                  style={{ fontSize: 11, fill: "#475569" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Workload is context, not performance — a high share may simply mean the member was
          assigned more work.
        </p>
      </CardBody>
    </Card>
  );
}
