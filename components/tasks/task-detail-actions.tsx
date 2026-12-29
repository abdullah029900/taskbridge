"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PenLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import { deleteTask, updateTask } from "@/app/(app)/tasks/actions";
import { TASK_STATUSES, TASK_STATUS_LABEL } from "@/lib/constants";
import type { MemberOption } from "@/components/tasks/types";
import type { Task, TaskStatus } from "@/types";

/**
 * Task detail header actions: quick status select (submitting updateTask),
 * edit dialog (scope-aware) and delete with confirmation. Buttons are hidden
 * client-side only — the server actions re-check every permission.
 */
export function TaskDetailActions({
  task,
  projectName,
  members,
  canEdit,
  editScope,
  canDelete,
}: {
  task: Task;
  projectName: string;
  /** Workspace members — populate the assignee select in the edit dialog. */
  members: MemberOption[];
  canEdit: boolean;
  editScope: "any" | "assigned";
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setStatus(task.status);
  }, [task.status]);

  const changeStatus = (next: TaskStatus) => {
    if (next === status) return;
    const prev = status;
    setStatus(next);
    startTransition(async () => {
      const res = await updateTask({ taskId: task.id, status: next });
      if (res.ok) {
        toast.success(`Moved to ${TASK_STATUS_LABEL[next]}`);
        router.refresh();
      } else {
        setStatus(prev);
        toast.error(res.error);
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2">
        <label
          htmlFor="task-quick-status"
          className="text-[13px] font-medium text-secondary"
        >
          Status
        </label>
        <Select
          id="task-quick-status"
          className="h-9 w-36 text-[13px]"
          value={status}
          disabled={pending}
          onChange={(e) => changeStatus(e.target.value as TaskStatus)}
        >
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
      </div>

      {canEdit && (
        <Button variant="secondary" onClick={() => setEditOpen(true)}>
          <PenLine className="h-4 w-4" />
          Edit task
        </Button>
      )}
      {canDelete && (
        <Button
          variant="secondary"
          className="text-error hover:bg-error-container hover:text-error"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      )}

      <TaskFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        projects={[]}
        members={members}
        task={task}
        projectName={projectName}
        scope={editScope}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete task"
        description={`"${task.title}" and its comments and attachments will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete task"
        destructive
        action={() => deleteTask({ taskId: task.id })}
        onDone={() => router.push("/tasks")}
      />
    </div>
  );
}
