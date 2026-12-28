"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { moveTask } from "@/app/(app)/tasks/actions";
import { TaskCard } from "@/components/tasks/task-card";
import {
  TASK_STATUSES,
  TASK_STATUS_CLASS,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { TaskStatus, TaskWithPeople } from "@/types";

/**
 * Kanban board with native HTML5 drag-and-drop. Drops move the task
 * optimistically to the target column, then call the `moveTask` server
 * action; on failure the board is refreshed back to server truth.
 */

/** Extract the text-color utility of a status for the column accent dot. */
function statusDotClass(status: TaskStatus): string {
  return (
    TASK_STATUS_CLASS[status]
      .split(" ")
      .find((c) => c.startsWith("text-")) ?? "text-slate-500"
  );
}

export function KanbanBoard({
  tasks,
  /** Role may move any card (OWNER/MANAGER). */
  canDragAny,
  /** Role may move own assigned cards (MEMBER). */
  canDragAssigned,
  currentUserId,
}: {
  tasks: TaskWithPeople[];
  canDragAny: boolean;
  canDragAssigned: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<TaskWithPeople[]>(tasks);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setItems(tasks);
  }, [tasks]);

  const byStatus = useMemo(() => {
    const map = new Map<TaskStatus, TaskWithPeople[]>();
    for (const s of TASK_STATUSES) map.set(s, []);
    for (const t of items) map.get(t.status)?.push(t);
    return map;
  }, [items]);

  /** Optimistic local move: relink the flat list so each status group stays ordered. */
  const applyOptimistic = (
    taskId: string,
    status: TaskStatus,
    beforeTaskId: string | null
  ) => {
    setItems((prev) => {
      const moved = prev.find((t) => t.id === taskId);
      if (!moved) return prev;
      const rest = prev.filter((t) => t.id !== taskId);
      const updated: TaskWithPeople = { ...moved, status };
      if (beforeTaskId && beforeTaskId !== taskId) {
        const bIdx = rest.findIndex((t) => t.id === beforeTaskId);
        if (bIdx >= 0 && rest[bIdx].status === status) {
          return [...rest.slice(0, bIdx), updated, ...rest.slice(bIdx)];
        }
      }
      let lastIdx = -1;
      for (let i = 0; i < rest.length; i++) {
        if (rest[i].status === status) lastIdx = i;
      }
      if (lastIdx === -1) return [...rest, updated];
      return [
        ...rest.slice(0, lastIdx + 1),
        updated,
        ...rest.slice(lastIdx + 1),
      ];
    });
  };

  const handleDrop = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    setDragOverStatus(null);
    setDraggingId(null);
    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;

    // Which card does the drop land on? Top half → before it, bottom half → after.
    const cardEl = (e.target as HTMLElement).closest?.(
      "[data-task-card]"
    ) as HTMLElement | null;
    let beforeTaskId: string | null = null;
    if (cardEl) {
      const cardId = cardEl.dataset.taskId;
      const rect = cardEl.getBoundingClientRect();
      if (cardId === taskId) {
        // Dropped onto itself — keep the card in its current slot.
        const group = items.filter((t) => t.status === status);
        const mIdx = group.findIndex((t) => t.id === taskId);
        beforeTaskId = group[mIdx + 1]?.id ?? null;
      } else {
        const column = items.filter(
          (t) => t.status === status && t.id !== taskId
        );
        const idx = cardId ? column.findIndex((t) => t.id === cardId) : -1;
        if (idx >= 0) {
          beforeTaskId =
            e.clientY < rect.top + rect.height / 2
              ? column[idx].id
              : (column[idx + 1]?.id ?? null);
        }
      }
    }

    applyOptimistic(taskId, status, beforeTaskId);
    startTransition(async () => {
      const res = await moveTask({ taskId, status, beforeTaskId });
      if (!res.ok) {
        toast.error(res.error);
        router.refresh();
      }
    });
  };

  const canDragCard = (task: TaskWithPeople) =>
    canDragAny || (canDragAssigned && task.assignee_id === currentUserId);

  return (
    <div className="overflow-x-auto pb-3" role="list" aria-label="Task board">
      <div className="flex min-w-max items-stretch gap-4 px-0.5 pt-0.5">
        {TASK_STATUSES.map((status) => {
          const column = byStatus.get(status) ?? [];
          const active = dragOverStatus === status;
          return (
            <section
              key={status}
              aria-label={`${TASK_STATUS_LABEL[status]} column, ${column.length} tasks`}
              className={cn(
                "flex w-[290px] shrink-0 flex-col rounded-xl border border-slate-200 bg-slate-50/80",
                active && "kanban-drop-active"
              )}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverStatus !== status) setDragOverStatus(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverStatus((s) => (s === status ? null : s));
                }
              }}
              onDrop={(e) => handleDrop(e, status)}
            >
              <header className="flex items-center gap-2 px-3.5 pb-2 pt-3.5">
                <span
                  aria-hidden
                  className={cn("h-2.5 w-2.5 rounded-full bg-current", statusDotClass(status))}
                />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {TASK_STATUS_LABEL[status]}
                </h3>
                <span className="ml-auto rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                  {column.length}
                </span>
              </header>
              <div className="flex max-h-[calc(100vh-300px)] min-h-[72px] flex-col gap-2.5 overflow-y-auto px-2.5 pb-3">
                {column.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    draggable={canDragCard(task)}
                    dragging={draggingId === task.id}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", task.id);
                      e.dataTransfer.effectAllowed = "move";
                      setDraggingId(task.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverStatus(null);
                    }}
                  />
                ))}
                {column.length === 0 && (
                  <p className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 px-2 py-6 text-center text-[11px] text-slate-400">
                    {canDragAny || canDragAssigned
                      ? "Drop tasks here"
                      : "No tasks"}
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
