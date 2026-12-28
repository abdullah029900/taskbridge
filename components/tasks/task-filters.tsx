"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABEL,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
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

  const selectClass = "h-9.5 w-auto text-xs";

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-[var(--shadow-card)]">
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
          placeholder="Search tasks…"
          aria-label="Search tasks by title or description"
          className="h-9.5 w-52 pl-8 text-xs"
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

      <Button
        variant={current.mine ? "subtle" : "secondary"}
        size="sm"
        aria-pressed={current.mine}
        onClick={() =>
          apply(current.mine ? { mine: null } : { mine: "1", assignee: null })
        }
      >
        <UserCheck className="h-3.5 w-3.5" />
        My tasks
      </Button>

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
    </div>
  );
}
