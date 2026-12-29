"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { GripVertical, MessageSquare, Paperclip } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { BadgeTone } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { TASK_PRIORITY_LABEL } from "@/lib/constants";
import { cn, dueState, fmtDate } from "@/lib/utils";
import type { TaskPriority, TaskWithPeople } from "@/types";

/** Priority chip tones: High/Urgent = danger, Medium = warning, Low = neutral. */
const TASK_PRIORITY_TONE: Record<TaskPriority, BadgeTone> = {
  LOW: "neutral",
  MEDIUM: "warning",
  HIGH: "danger",
  URGENT: "danger",
};

/**
 * Draggable kanban card (HTML5 drag-and-drop). Sets the task id on
 * dataTransfer and guards the click-to-open navigation so a finished drag
 * never triggers navigation.
 */
export function TaskCard({
  task,
  draggable,
  dragging,
  onDragStart,
  onDragEnd,
}: {
  task: TaskWithPeople;
  /** Whether the current user may drag this card (role + assignment). */
  draggable: boolean;
  dragging: boolean;
  onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
}) {
  const router = useRouter();
  const clickSuppressedUntil = useRef(0);

  const open = () => {
    if (Date.now() < clickSuppressedUntil.current) return;
    router.push(`/tasks/${task.id}`);
  };

  const due = dueState(task.due_date);

  return (
    <div
      data-task-card="true"
      data-task-id={task.id}
      draggable={draggable}
      onDragStart={(e) => {
        clickSuppressedUntil.current = Date.now() + 200;
        onDragStart(e);
      }}
      onDragEnd={() => {
        clickSuppressedUntil.current = Date.now() + 200;
        onDragEnd();
      }}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Task: ${task.title}. Press Enter to open.${
        draggable ? " Drag to change status." : ""
      }`}
      className={cn(
        "group/card cursor-pointer rounded-lg border border-border-subtle bg-surface p-3.5 shadow-[var(--shadow-card)] transition-colors duration-150 focus-visible:outline-none",
        draggable ? "hover:border-primary" : "cursor-default",
        dragging && "kanban-card-dragging"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="font-mono text-xs text-slate-400"
          title={task.id}
          aria-label={`Task id ${task.id}`}
        >
          #{task.id.slice(0, 8)}
        </span>
        {draggable && (
          <GripVertical
            aria-hidden
            className="h-4 w-4 shrink-0 text-slate-300 opacity-0 transition-opacity group-hover/card:opacity-100"
          />
        )}
      </div>

      <h4 className="mt-1.5 line-clamp-2 text-sm font-medium leading-5 text-slate-900">
        {task.title}
      </h4>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-[13px] leading-[18px] text-secondary">
          {task.description}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge tone="neutral">{task.project_name}</Badge>
        <Badge tone={TASK_PRIORITY_TONE[task.priority]}>
          {TASK_PRIORITY_LABEL[task.priority]}
        </Badge>
      </div>

      <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
        {task.comment_count > 0 && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden />
            {task.comment_count}
          </span>
        )}
        {task.attachment_count > 0 && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Paperclip className="h-3.5 w-3.5" aria-hidden />
            {task.attachment_count}
          </span>
        )}
        <span
          className={cn(
            "ml-auto text-[12px] tabular-nums",
            due === "overdue" && "font-medium text-error"
          )}
        >
          {task.due_date ? fmtDate(task.due_date) : "No due date"}
        </span>
        {task.assignee_name ? (
          <Avatar
            name={task.assignee_name}
            color={task.assignee_color ?? "#4f46e5"}
            size="xs"
          />
        ) : (
          <span
            aria-hidden
            title="Unassigned"
            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-surface-container-high text-[8px] font-medium text-slate-400"
          >
            ?
          </span>
        )}
      </div>
    </div>
  );
}
