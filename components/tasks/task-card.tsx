"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Calendar, MessageSquare, Paperclip } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { TASK_PRIORITY_CLASS, TASK_PRIORITY_LABEL } from "@/lib/constants";
import { cn, DUE_STATE_CLASS, dueState, fmtDate } from "@/lib/utils";
import type { TaskWithPeople } from "@/types";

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
        "group/card cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-[var(--shadow-card)] transition-shadow hover:shadow-md focus-visible:outline-none",
        draggable ? "hover:border-brand-300" : "cursor-default",
        dragging && "kanban-card-dragging"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Badge className={TASK_PRIORITY_CLASS[task.priority]}>
          {TASK_PRIORITY_LABEL[task.priority]}
        </Badge>
        {draggable && (
          <span
            aria-hidden
            className="text-slate-300 opacity-0 transition-opacity group-hover/card:opacity-100"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4 fill-current">
              <circle cx="5" cy="3" r="1.4" />
              <circle cx="11" cy="3" r="1.4" />
              <circle cx="5" cy="8" r="1.4" />
              <circle cx="11" cy="8" r="1.4" />
              <circle cx="5" cy="13" r="1.4" />
              <circle cx="11" cy="13" r="1.4" />
            </svg>
          </span>
        )}
      </div>

      <h4 className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-5 text-slate-900">
        {task.title}
      </h4>

      <p className="mt-1 truncate text-[11px] text-slate-400">{task.project_name}</p>

      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            className={cn(
              "flex items-center gap-1 text-[11px]",
              DUE_STATE_CLASS[due]
            )}
          >
            <Calendar className="h-3 w-3 shrink-0" aria-hidden />
            {task.due_date ? fmtDate(task.due_date) : "No due date"}
          </p>
          {(task.comment_count > 0 || task.attachment_count > 0) && (
            <p className="mt-1.5 flex items-center gap-2.5 text-[11px] text-slate-400">
              {task.comment_count > 0 && (
                <span className="inline-flex items-center gap-0.5">
                  <MessageSquare className="h-3 w-3" aria-hidden />
                  {task.comment_count}
                </span>
              )}
              {task.attachment_count > 0 && (
                <span className="inline-flex items-center gap-0.5">
                  <Paperclip className="h-3 w-3" aria-hidden />
                  {task.attachment_count}
                </span>
              )}
            </p>
          )}
        </div>
        {task.assignee_name ? (
          <Avatar
            name={task.assignee_name}
            color={task.assignee_color ?? "#4f46e5"}
            size="sm"
          />
        ) : (
          <span className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-full border border-dashed border-slate-300 text-[9px] font-medium text-slate-400">
            ?
          </span>
        )}
      </div>
    </div>
  );
}
