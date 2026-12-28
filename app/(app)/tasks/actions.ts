"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { newId } from "@/server/auth";
import { requireUser } from "@/server/session";
import {
  HttpError,
  can,
  requireProject,
  requireTask,
  canModifyTask,
} from "@/server/authz";
import { logActivity, ACTIVITY_ACTION } from "@/server/activity";
import { notify } from "@/server/notify";
import { deleteFile } from "@/server/storage";
import {
  taskCreateSchema,
  taskUpdateSchema,
  commentSchema,
  firstIssue,
} from "@/server/validators";
import {
  TASK_STATUSES,
  TASK_STATUS_LABEL,
} from "@/lib/constants";
import type {
  ActionResult,
  Task,
  TaskStatus,
  WorkspaceRole,
} from "@/types";

/**
 * Task mutations (create / update / kanban move / delete / comment).
 *
 * Authorization on every action:
 * - create needs `task.create` in the task's project workspace,
 * - update/move go through `canModifyTask` (assigned members may only
 *   change status + actual hours),
 * - delete needs `task.delete`,
 * - comments need `comment.create`.
 *
 * Status transitions set/clear `completed_at` and notify the task creator.
 * Assignment changes notify the new assignee. All mutations are logged.
 */

const nowISO = () => new Date().toISOString();

const moveTaskSchema = z.object({
  taskId: z.string().min(1),
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]),
  beforeTaskId: z.string().nullable().optional(),
});

const deleteTaskSchema = z.object({
  taskId: z.string().min(1),
});

/** Assignees must be workspace members that can actually work on tasks. */
function validateAssignee(workspaceId: string, assigneeId: string): { name: string } {
  const row = getDb()
    .prepare(
      `SELECT m.role, u.name FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.workspace_id = ? AND m.user_id = ?`
    )
    .get(workspaceId, assigneeId) as
    | { role: WorkspaceRole; name: string }
    | undefined;
  if (!row) {
    throw new HttpError(400, "Assignee must be a member of this workspace");
  }
  if (row.role === "VIEWER") {
    throw new HttpError(400, "Viewers cannot be assigned tasks");
  }
  return { name: row.name };
}

function checkDates(start: string | null, due: string | null): void {
  if (start && due && due < start) {
    throw new HttpError(400, "Due date must be on or after the start date");
  }
}

/** Append position for a brand-new task in a status column. */
function nextPosition(workspaceId: string, status: TaskStatus): number {
  const row = getDb()
    .prepare(
      `SELECT MAX(position) AS m FROM tasks WHERE workspace_id = ? AND status = ?`
    )
    .get(workspaceId, status) as { m: number | null };
  return (row.m ?? 0) + 1;
}

interface ColumnTask {
  id: string;
  position: number;
}

/**
 * Fractions-of-gap positioning: place the moved task between its new
 * neighbours when an integer slot is available; otherwise reindex the whole
 * column 1..N (rare — only when a column runs out of gaps).
 */
function computeMovePosition(
  column: ColumnTask[],
  movedId: string,
  beforeTaskId: string | null
): { position: number; reindex: Array<{ id: string; position: number }> | null } {
  let insertAt = column.length;
  if (beforeTaskId) {
    const i = column.findIndex((t) => t.id === beforeTaskId);
    if (i >= 0) insertAt = i;
  }
  const prevPos = insertAt > 0 ? column[insertAt - 1].position : null;
  const nextPos = insertAt < column.length ? column[insertAt].position : null;

  if (prevPos === null && nextPos === null) return { position: 1, reindex: null };
  if (nextPos === null) return { position: (prevPos as number) + 1, reindex: null };
  if (prevPos === null) {
    if (nextPos > 1) return { position: nextPos - 1, reindex: null };
  } else {
    const mid = Math.floor((prevPos + nextPos) / 2);
    if (mid > prevPos) return { position: mid, reindex: null };
  }
  const ordered = [
    ...column.slice(0, insertAt).map((t) => t.id),
    movedId,
    ...column.slice(insertAt).map((t) => t.id),
  ];
  return {
    position: insertAt + 1,
    reindex: ordered.map((id, idx) => ({ id, position: idx + 1 })),
  };
}

function notifyCreatorOfStatus(
  task: Task,
  to: TaskStatus,
  actorId: string,
  actorName: string,
  workspaceId: string
): void {
  if (task.created_by === actorId) return;
  notify({
    userId: task.created_by,
    workspaceId,
    type: "TASK_STATUS_CHANGED",
    title: `Status updated: ${task.title}`,
    body: `${actorName} moved it to ${TASK_STATUS_LABEL[to]}.`,
    link: `/tasks/${task.id}`,
  });
}

function revalidateTask(taskId: string, projectId: string): void {
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
}

export async function createTask(
  input: z.infer<typeof taskCreateSchema>
): Promise<ActionResult<{ taskId: string }>> {
  try {
    const user = await requireUser();
    const data = taskCreateSchema.parse(input);

    const { project, workspace, role } = requireProject(data.projectId, user.id);
    if (!can(role, "task.create")) {
      throw new HttpError(403, "You do not have permission to do that");
    }

    const assigneeId = data.assigneeId ? data.assigneeId : null;
    let assigneeName: string | null = null;
    if (assigneeId) assigneeName = validateAssignee(workspace.id, assigneeId).name;

    const startDate = data.startDate ? data.startDate : null;
    const dueDate = data.dueDate ? data.dueDate : null;
    checkDates(startDate, dueDate);

    const db = getDb();
    const now = nowISO();
    const taskId = newId();
    const position = nextPosition(workspace.id, data.status);

    db.prepare(
      `INSERT INTO tasks
         (id, workspace_id, project_id, title, description, assignee_id, created_by,
          status, priority, start_date, due_date, estimated_hours, actual_hours,
          position, completed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`
    ).run(
      taskId,
      workspace.id,
      project.id,
      data.title,
      data.description,
      assigneeId,
      user.id,
      data.status,
      data.priority,
      startDate,
      dueDate,
      data.estimatedHours ?? null,
      position,
      data.status === "COMPLETED" ? now : null,
      now,
      now
    );

    logActivity({
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.TASK_CREATED,
      entityType: "task",
      entityId: taskId,
      entityLabel: data.title,
      metadata: { status: data.status, priority: data.priority },
    });

    if (assigneeId && assigneeName) {
      logActivity({
        workspaceId: workspace.id,
        projectId: project.id,
        actorId: user.id,
        action: ACTIVITY_ACTION.TASK_ASSIGNED,
        entityType: "task",
        entityId: taskId,
        entityLabel: data.title,
        metadata: { assigneeId, assigneeName },
      });
      if (assigneeId !== user.id) {
        notify({
          userId: assigneeId,
          workspaceId: workspace.id,
          type: "TASK_ASSIGNED",
          title: `Task assigned: ${data.title}`,
          body: `${user.name} assigned you a task in ${project.name} (${TASK_STATUS_LABEL[data.status]}).`,
          link: `/tasks/${taskId}`,
        });
      }
    }

    revalidateTask(taskId, project.id);
    return { ok: true, data: { taskId } };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("createTask failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function updateTask(
  input: z.infer<typeof taskUpdateSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = taskUpdateSchema.parse(input);

    const ctx = requireTask(data.taskId, user.id);
    const { task, project, workspace } = ctx;
    const mod = canModifyTask(ctx, user.id);
    if (!mod.allowed) {
      throw new HttpError(403, "You do not have permission to do that");
    }

    if (mod.scope === "assigned") {
      const prohibited = (
        ["title", "description", "assigneeId", "priority", "startDate", "dueDate", "estimatedHours", "position"] as const
      ).filter((k) => data[k] !== undefined);
      if (prohibited.length > 0) {
        throw new HttpError(
          403,
          "You can only update the status and actual hours of tasks assigned to you"
        );
      }
    }

    const db = getDb();
    const now = nowISO();
    const sets: string[] = [];
    const params: unknown[] = [];
    const changed: string[] = [];

    if (data.title !== undefined && data.title !== task.title) {
      sets.push("title = ?");
      params.push(data.title);
      changed.push("title");
    }
    if (data.description !== undefined && data.description !== task.description) {
      sets.push("description = ?");
      params.push(data.description);
      changed.push("description");
    }
    if (data.priority !== undefined && data.priority !== task.priority) {
      sets.push("priority = ?");
      params.push(data.priority);
      changed.push("priority");
    }

    const startDate =
      data.startDate !== undefined
        ? data.startDate === ""
          ? null
          : data.startDate
        : task.start_date;
    const dueDate =
      data.dueDate !== undefined
        ? data.dueDate === ""
          ? null
          : data.dueDate
        : task.due_date;
    checkDates(startDate, dueDate);
    if (startDate !== task.start_date) {
      sets.push("start_date = ?");
      params.push(startDate);
      changed.push("start_date");
    }
    if (dueDate !== task.due_date) {
      sets.push("due_date = ?");
      params.push(dueDate);
      changed.push("due_date");
    }

    let statusChanged = false;
    let newStatus = task.status;
    if (data.status !== undefined && data.status !== task.status) {
      if (!TASK_STATUSES.includes(data.status)) {
        throw new HttpError(400, "Invalid status");
      }
      statusChanged = true;
      newStatus = data.status;
      sets.push("status = ?");
      params.push(data.status);
      changed.push("status");
      sets.push("completed_at = ?");
      params.push(
        data.status === "COMPLETED" ? (task.completed_at ?? now) : null
      );
    }

    let newAssigneeId = task.assignee_id;
    let assigneeName: string | null = null;
    if (data.assigneeId !== undefined) {
      newAssigneeId = data.assigneeId === "" ? null : data.assigneeId;
      if (newAssigneeId !== task.assignee_id) {
        if (newAssigneeId) {
          assigneeName = validateAssignee(workspace.id, newAssigneeId).name;
        }
        sets.push("assignee_id = ?");
        params.push(newAssigneeId);
        changed.push("assignee");
      }
    }

    if (data.estimatedHours !== undefined && data.estimatedHours !== task.estimated_hours) {
      sets.push("estimated_hours = ?");
      params.push(data.estimatedHours);
      changed.push("estimated_hours");
    }
    if (data.actualHours !== undefined && data.actualHours !== task.actual_hours) {
      sets.push("actual_hours = ?");
      params.push(data.actualHours);
      changed.push("actual_hours");
    }
    if (data.position !== undefined && data.position !== task.position) {
      sets.push("position = ?");
      params.push(data.position);
      changed.push("position");
    }

    if (sets.length === 0) {
      return { ok: true };
    }

    params.push(now, task.id);
    db.prepare(
      `UPDATE tasks SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`
    ).run(...params);

    const nextTitle = data.title ?? task.title;

    if (statusChanged) {
      logActivity({
        workspaceId: workspace.id,
        projectId: project.id,
        actorId: user.id,
        action: ACTIVITY_ACTION.TASK_STATUS_CHANGED,
        entityType: "task",
        entityId: task.id,
        entityLabel: nextTitle,
        metadata: { from: task.status, to: newStatus },
      });
      notifyCreatorOfStatus(task, newStatus, user.id, user.name, workspace.id);
    }
    if (newAssigneeId !== task.assignee_id && newAssigneeId) {
      logActivity({
        workspaceId: workspace.id,
        projectId: project.id,
        actorId: user.id,
        action: ACTIVITY_ACTION.TASK_ASSIGNED,
        entityType: "task",
        entityId: task.id,
        entityLabel: nextTitle,
        metadata: { assigneeId: newAssigneeId, assigneeName },
      });
      if (newAssigneeId !== user.id) {
        notify({
          userId: newAssigneeId,
          workspaceId: workspace.id,
          type: "TASK_ASSIGNED",
          title: `Task assigned: ${nextTitle}`,
          body: `${user.name} assigned you a task in ${project.name}.`,
          link: `/tasks/${task.id}`,
        });
      }
    }
    if (dueDate !== task.due_date) {
      logActivity({
        workspaceId: workspace.id,
        projectId: project.id,
        actorId: user.id,
        action: ACTIVITY_ACTION.TASK_DEADLINE_CHANGED,
        entityType: "task",
        entityId: task.id,
        entityLabel: nextTitle,
        metadata: { from: task.due_date, to: dueDate },
      });
    }
    logActivity({
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.TASK_UPDATED,
      entityType: "task",
      entityId: task.id,
      entityLabel: nextTitle,
      metadata: { changed },
    });

    revalidateTask(task.id, project.id);
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("updateTask failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/**
 * Kanban drop handler. Moves a task to a status column at the position
 * before `beforeTaskId` (append at the end when null). Assignees may move
 * their own cards; managers/owners may move any card. Runs on every drop —
 * kept to a handful of prepared statements.
 */
export async function moveTask(
  input: z.infer<typeof moveTaskSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = moveTaskSchema.parse(input);

    const ctx = requireTask(data.taskId, user.id);
    const { task, project, workspace } = ctx;
    const mod = canModifyTask(ctx, user.id);
    if (!mod.allowed) {
      throw new HttpError(403, "You can only move tasks assigned to you");
    }
    if (!TASK_STATUSES.includes(data.status)) {
      throw new HttpError(400, "Invalid status");
    }

    const statusChanged = data.status !== task.status;
    const now = nowISO();
    const completedAt = statusChanged
      ? data.status === "COMPLETED"
        ? (task.completed_at ?? now)
        : null
      : task.completed_at;

    const column = getDb()
      .prepare(
        `SELECT id, position FROM tasks
         WHERE workspace_id = ? AND status = ? AND id != ?
         ORDER BY position ASC, created_at ASC`
      )
      .all(workspace.id, data.status, task.id) as ColumnTask[];
    const { position, reindex } = computeMovePosition(
      column,
      task.id,
      data.beforeTaskId ?? null
    );

    if (!statusChanged && position === task.position && !reindex) {
      return { ok: true }; // dropped exactly where it already was
    }

    const db = getDb();
    const run = db.transaction(() => {
      db.prepare(
        `UPDATE tasks SET status = ?, position = ?, completed_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(data.status, position, completedAt, now, task.id);
      if (reindex) {
        const stmt = db.prepare(`UPDATE tasks SET position = ? WHERE id = ?`);
        for (const row of reindex) {
          if (row.id !== task.id) stmt.run(row.position, row.id);
        }
      }
    });
    run();

    if (statusChanged) {
      logActivity({
        workspaceId: workspace.id,
        projectId: project.id,
        actorId: user.id,
        action: ACTIVITY_ACTION.TASK_STATUS_CHANGED,
        entityType: "task",
        entityId: task.id,
        entityLabel: task.title,
        metadata: { from: task.status, to: data.status },
      });
      notifyCreatorOfStatus(task, data.status, user.id, user.name, workspace.id);
    }

    revalidateTask(task.id, project.id);
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("moveTask failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function deleteTask(
  input: z.infer<typeof deleteTaskSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = deleteTaskSchema.parse(input);

    const ctx = requireTask(data.taskId, user.id);
    const { task, project, workspace } = ctx;
    if (!can(ctx.role, "task.delete")) {
      throw new HttpError(403, "You do not have permission to do that");
    }

    const db = getDb();
    const attachments = db
      .prepare(`SELECT id, file_key FROM task_attachments WHERE task_id = ?`)
      .all(task.id) as Array<{ id: string; file_key: string }>;

    const run = db.transaction(() => {
      for (const a of attachments) {
        db.prepare(`DELETE FROM task_attachments WHERE id = ?`).run(a.id);
      }
      db.prepare(`DELETE FROM tasks WHERE id = ?`).run(task.id);
    });
    run();
    // File cleanup after the rows are gone — best effort.
    for (const a of attachments) {
      deleteFile(a.file_key);
    }

    logActivity({
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.TASK_DELETED,
      entityType: "task",
      entityId: task.id,
      entityLabel: task.title,
      metadata: { title: task.title, projectId: project.id },
    });

    revalidatePath("/tasks");
    revalidatePath("/projects");
    revalidatePath(`/projects/${project.id}`);
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("deleteTask failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function addComment(
  input: z.infer<typeof commentSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = commentSchema.parse(input);

    const ctx = requireTask(data.taskId, user.id);
    const { task, project, workspace } = ctx;
    if (!can(ctx.role, "comment.create")) {
      throw new HttpError(403, "You do not have permission to do that");
    }

    const db = getDb();
    const now = nowISO();
    db.prepare(
      `INSERT INTO task_comments (id, task_id, author_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(newId(), task.id, user.id, data.body, now, now);

    const excerpt =
      data.body.length > 120 ? `${data.body.slice(0, 120)}…` : data.body;
    const recipients = new Set(
      [task.assignee_id, task.created_by].filter(
        (id): id is string => !!id && id !== user.id
      )
    );
    for (const recipient of recipients) {
      notify({
        userId: recipient,
        workspaceId: workspace.id,
        type: "TASK_COMMENTED",
        title: `New comment: ${task.title}`,
        body: `${user.name}: ${excerpt}`,
        link: `/tasks/${task.id}`,
      });
    }

    logActivity({
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.TASK_COMMENTED,
      entityType: "task",
      entityId: task.id,
      entityLabel: task.title,
    });

    revalidatePath(`/tasks/${task.id}`);
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("addComment failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
