"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Underline tabs for the project detail page (Overview / Tasks / Members).
 * Panels are server-rendered and passed in as props; switching is pure
 * client-side visibility toggling.
 */
export function ProjectTabs({
  overview,
  tasks,
  members,
  tasksCount,
  membersCount,
}: {
  overview: React.ReactNode;
  tasks: React.ReactNode;
  members: React.ReactNode;
  tasksCount: number;
  membersCount: number;
}) {
  const [tab, setTab] = useState<"overview" | "tasks" | "members">("overview");

  const tabs = [
    { id: "overview" as const, label: "Overview" },
    { id: "tasks" as const, label: `Tasks (${tasksCount})` },
    { id: "members" as const, label: `Members (${membersCount})` },
  ];

  return (
    <section className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Project sections"
        className="flex items-center gap-6 border-b border-border-subtle"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px border-b-2 pb-3 text-sm font-medium transition-colors duration-150",
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-secondary hover:text-slate-900"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tabs.find((t) => t.id === tab)!.label}>
        {tab === "overview" && overview}
        {tab === "tasks" && tasks}
        {tab === "members" && members}
      </div>
    </section>
  );
}
