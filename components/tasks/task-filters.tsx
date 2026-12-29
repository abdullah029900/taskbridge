"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABEL,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { MemberOption, ProjectOption } from "@/components/tasks/types";

export interface TaskFilterState {
  project: string;
  assignee: string;
  priority: string;
  status: string;
  q: string;
  mine: boolean;
}

/**
 * Filter bar for the tasks page. Selects are populated with the workspace's
 * projects and members; every change pushes a new URL query (the page is a
 * server component that reads searchParams).
 */
export function TaskFilters({
  projects,
  members,
  current,
  view,
}: {
  projects: ProjectOption[];
  members: MemberOption[];
  current: TaskFilterState;
  view: "board" | "table";
}) {
  const router = useRouter();
  const [search, setSearch] = useState(current.q);

  const apply = (changes: Record<string, string | null>) => {
    const base: Record<string, string> = { view };
    if (current.project) base.project = current.project;
    if (current.assignee) base.assignee = current.assignee;
    if (current.priority) base.priority = current.priority;
    if (current.status) base.status = current.status;
    if (current.q) base.q = current.q;
    if (current.mine) base.mine = "1";
    const merged = { ...base, ...changes };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (v) sp.set(k, v);
    }
    const qs = sp.toString();
    router.replace(qs ? `/tasks?${qs}` : "/tasks", { scroll: false });
  };

  const hasFilters =
    !!(
      current.project ||
      current.assignee ||
      current.priority ||
      current.status ||
      current.q ||
      current.mine
    );

  const selectClass = "h-9 w-auto text-[13px]";

  return (
    <Card className="flex flex-wrap items-center gap-2 p-3">
      <form
        className="relative"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          apply({ q: search.trim() || null });
        }}
      >
        <Search
          className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by title or ID..."
          aria-label="Filter tasks by title or ID"
          className="h-9 w-64 pl-8.5 text-[13px]"
        />
      </form>

      <Select
        aria-label="Filter by project"
        className={selectClass}
        value={current.project}
        onChange={(e) => apply({ project: e.target.value || null })}
      >
        <option value="">All projects</option>
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter by assignee"
        className={selectClass}
        value={current.mine ? "" : current.assignee}
        onChange={(e) => apply({ assignee: e.target.value || null, mine: null })}
        disabled={current.mine}
      >
        <option value="">Anyone</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter by priority"
        className={selectClass}
        value={current.priority}
        onChange={(e) => apply({ priority: e.target.value || null })}
      >
        <option value="">Any priority</option>
        {TASK_PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {TASK_PRIORITY_LABEL[p]}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filter by status"
        className={selectClass}
        value={current.status}
        onChange={(e) => apply({ status: e.target.value || null })}
      >
        <option value="">Any status</option>
        {TASK_STATUSES.map((s) => (
          <option key={s} value={s}>
            {TASK_STATUS_LABEL[s]}
          </option>
        ))}
      </Select>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setSearch("");
            apply({ project: null, assignee: null, priority: null, status: null, q: null, mine: null });
          }}
        >
          <X className="h-3.5 w-3.5" />
          Clear
        </Button>
      )}

      <button
        type="button"
        aria-pressed={current.mine}
        onClick={() =>
          apply(current.mine ? { mine: null } : { mine: "1", assignee: null })
        }
        className="ml-auto inline-flex items-center gap-2 text-[13px] font-medium text-secondary transition-colors hover:text-slate-900"
      >
        <span
          aria-hidden
          className={cn(
            "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150",
            current.mine ? "bg-primary" : "bg-surface-container-high"
          )}
        >
          <span
            className={cn(
              "inline-block h-4 w-4 rounded-full bg-surface shadow-sm transition-transform duration-150",
              current.mine ? "translate-x-4.5" : "translate-x-0.5"
            )}
          />
        </span>
        My tasks
      </button>
    </Card>
  );
}
