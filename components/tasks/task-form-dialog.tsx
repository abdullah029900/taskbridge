"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { createTask, updateTask } from "@/app/(app)/tasks/actions";
import type { MemberOption, ProjectOption } from "@/components/tasks/types";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABEL,
  TASK_STATUSES,
  TASK_STATUS_LABEL,
  ROLE_LABEL,
} from "@/lib/constants";
import type { Task, TaskPriority, TaskStatus } from "@/types";

/**
 * Create / edit task dialog.
 * - Create: project is required, status limited to Backlog / To Do.
 * - Edit (full): managers/owners may edit every field including all statuses.
 * - Edit (assigned scope): the assignee may only update status + actual hours.
 */

const fullFormSchema = z
  .object({
    projectId: z.string().min(1, "Select a project"),
    title: z.string().trim().min(2, "Task title is too short").max(160, "Task title is too long"),
    description: z.string().trim().max(4000, "Description is too long"),
    assigneeId: z.string(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
    status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").or(z.literal("")),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").or(z.literal("")),
    estimatedHours: z.string(),
    actualHours: z.string(),
  })
  .refine((d) => !d.startDate || !d.dueDate || d.dueDate >= d.startDate, {
    message: "Due date must be on or after the start date",
    path: ["dueDate"],
  })
  .refine((d) => d.estimatedHours === "" || validHours(d.estimatedHours), {
    message: "Estimated hours must be a number between 0 and 1000",
    path: ["estimatedHours"],
  })
  .refine((d) => d.actualHours === "" || validHours(d.actualHours), {
    message: "Actual hours must be a number between 0 and 1000",
    path: ["actualHours"],
  });

const assignedFormSchema = z
  .object({
    status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]),
    actualHours: z.string(),
  })
  .refine((d) => d.actualHours === "" || validHours(d.actualHours), {
    message: "Actual hours must be a number between 0 and 1000",
    path: ["actualHours"],
  });

function validHours(value: string): boolean {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 1000;
}

const CREATE_STATUSES: TaskStatus[] = ["BACKLOG", "TODO"];

export function TaskFormDialog({
  open,
  onClose,
  projects,
  members,
  defaultProjectId,
  task,
  projectName,
  scope = "any",
}: {
  open: boolean;
  onClose: () => void;
  /** Project options (create mode). */
  projects: ProjectOption[];
  /** Workspace members — viewers are excluded from assignment. */
  members: MemberOption[];
  defaultProjectId?: string;
  /** Present in edit mode. */
  task?: Task;
  /** Project name for the fixed project display in edit mode. */
  projectName?: string;
  /** "assigned" restricts editing to status + actual hours. */
  scope?: "any" | "assigned";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("MEDIUM");
  const [status, setStatus] = useState<TaskStatus>("BACKLOG");
  const [startDate, setStartDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [estimatedHours, setEstimatedHours] = useState("");
  const [actualHours, setActualHours] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = !!task;
  const isAssignedScope = isEdit && scope === "assigned";
  const statusOptions = isEdit ? TASK_STATUSES : CREATE_STATUSES;
  const assignableMembers = members.filter((m) => m.role !== "VIEWER");

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setProjectId(task?.project_id ?? defaultProjectId ?? "");
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setAssigneeId(task?.assignee_id ?? "");
    setPriority(task?.priority ?? "MEDIUM");
    setStatus(task?.status ?? "BACKLOG");
    setStartDate(task?.start_date ?? "");
    setDueDate(task?.due_date ?? "");
    setEstimatedHours(task?.estimated_hours != null ? String(task.estimated_hours) : "");
    setActualHours(task?.actual_hours != null ? String(task.actual_hours) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = () => {
    if (isAssignedScope && task) {
      const parsed = assignedFormSchema.safeParse({ status, actualHours });
      if (!parsed.success) {
        setErrors({ [String(parsed.error.issues[0].path[0] ?? "form")]: parsed.error.issues[0].message });
        return;
      }
      setErrors({});
      startTransition(async () => {
        const res = await updateTask({
          taskId: task.id,
          status: parsed.data.status,
          actualHours:
            parsed.data.actualHours === "" ? undefined : Number(parsed.data.actualHours),
        });
        if (res.ok) {
          toast.success("Task updated");
          onClose();
          router.refresh();
        } else {
          toast.error(res.error);
        }
      });
      return;
    }

    const parsed = fullFormSchema.safeParse({
      projectId,
      title,
      description,
      assigneeId,
      priority,
      status,
      startDate,
      dueDate,
      estimatedHours,
      actualHours,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!map[key]) map[key] = issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    const d = parsed.data;
    const hours = (v: string) => (v === "" ? undefined : Number(v));

    startTransition(async () => {
      if (task) {
        const res = await updateTask({
          taskId: task.id,
          title: d.title,
          description: d.description,
          assigneeId: d.assigneeId,
          priority: d.priority,
          status: d.status,
          startDate: d.startDate,
          dueDate: d.dueDate,
          estimatedHours: hours(d.estimatedHours),
          actualHours: hours(d.actualHours),
        });
        if (res.ok) {
          toast.success("Task updated");
          onClose();
          router.refresh();
        } else {
          toast.error(res.error);
        }
      } else {
        const res = await createTask({
          projectId: d.projectId,
          title: d.title,
          description: d.description,
          assigneeId: d.assigneeId,
          priority: d.priority,
          status: d.status,
          startDate: d.startDate,
          dueDate: d.dueDate,
          estimatedHours: hours(d.estimatedHours),
        });
        if (res.ok) {
          toast.success("Task created");
          onClose();
          router.push(`/tasks/${res.data.taskId}`);
        } else {
          toast.error(res.error);
        }
      }
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={
        isAssignedScope
          ? "Update progress"
          : isEdit
            ? "Edit task"
            : "Create task"
      }
      description={
        isAssignedScope
          ? "As the assignee you can update the status and log actual hours."
          : isEdit
            ? "Update the task details."
            : "Create a task in one of your workspace projects."
      }
      width="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Saving…" : isEdit ? "Save changes" : "Create task"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {isAssignedScope ? (
          <>
            <Field label="Status" htmlFor="task-status" error={errors.status}>
              <Select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Actual hours"
              htmlFor="task-actual"
              error={errors.actualHours}
              hint="Time spent on this task so far."
            >
              <Input
                id="task-actual"
                type="number"
                min={0}
                max={1000}
                step={0.5}
                value={actualHours}
                onChange={(e) => setActualHours(e.target.value)}
                placeholder="e.g. 3.5"
              />
            </Field>
          </>
        ) : (
          <>
            <Field label="Project" htmlFor="task-project" error={errors.projectId}>
              {isEdit ? (
                <Input
                  id="task-project"
                  value={projectName ?? ""}
                  disabled
                  aria-readonly
                />
              ) : (
                <Select
                  id="task-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                >
                  <option value="">Select a project…</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="Title" htmlFor="task-title" error={errors.title}>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Prepare landing page copy"
                maxLength={160}
              />
            </Field>

            <Field label="Description" htmlFor="task-description" error={errors.description}>
              <Textarea
                id="task-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Details, acceptance criteria, links…"
                maxLength={4000}
              />
            </Field>

            <Field
              label="Assignee"
              htmlFor="task-assignee"
              error={errors.assigneeId}
              hint="Viewers cannot be assigned tasks."
            >
              <Select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {assignableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {ROLE_LABEL[m.role]}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Priority" htmlFor="task-priority" error={errors.priority}>
                <Select
                  id="task-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABEL[p]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Status"
                htmlFor="task-status"
                error={errors.status}
                hint={isEdit ? undefined : "New tasks start as Backlog or To Do."}
              >
                <Select
                  id="task-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date" htmlFor="task-start" error={errors.startDate}>
                <Input
                  id="task-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </Field>
              <Field label="Due date" htmlFor="task-due" error={errors.dueDate}>
                <Input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Estimated hours"
                htmlFor="task-est"
                error={errors.estimatedHours}
              >
                <Input
                  id="task-est"
                  type="number"
                  min={0}
                  max={1000}
                  step={0.5}
                  value={estimatedHours}
                  onChange={(e) => setEstimatedHours(e.target.value)}
                  placeholder="e.g. 4"
                />
              </Field>
              {isEdit && (
                <Field
                  label="Actual hours"
                  htmlFor="task-actual"
                  error={errors.actualHours}
                  hint="Time spent so far. Enter 0 to reset."
                >
                  <Input
                    id="task-actual"
                    type="number"
                    min={0}
                    max={1000}
                    step={0.5}
                    value={actualHours}
                    onChange={(e) => setActualHours(e.target.value)}
                    placeholder="e.g. 3.5"
                  />
                </Field>
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
