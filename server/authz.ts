import { getDb } from "@/server/db";
import { PERMISSIONS, roleAtLeast, type Permission } from "@/lib/constants";
import type { Project, Task, Workspace, WorkspaceMember, WorkspaceRole } from "@/types";

/**
 * Server-side authorization. Every server action and API route MUST go through
 * these helpers before reading or writing workspace-scoped data. Frontend
 * role checks are cosmetic only.
 */

export class HttpError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface WorkspaceContext {
  workspace: Workspace;
  role: WorkspaceRole;
}

export function can(role: WorkspaceRole, permission: Permission): boolean {
  return PERMISSIONS[permission].includes(role);
}

export function getMembership(workspaceId: string, userId: string): WorkspaceMember | null {
  return (
    (getDb()
      .prepare(
        `SELECT * FROM workspace_members WHERE workspace_id = ? AND user_id = ?`
      )
      .get(workspaceId, userId) as WorkspaceMember | undefined) ?? null
  );
}

/** Resolve membership; throws 404 (not a member → do not reveal existence) or passes role. */
export function requireWorkspace(
  workspaceId: string,
  userId: string,
  minRole?: WorkspaceRole
): WorkspaceContext {
  const workspace = getDb()
    .prepare(`SELECT * FROM workspaces WHERE id = ?`)
    .get(workspaceId) as Workspace | undefined;
  if (!workspace) throw new HttpError(404, "Workspace not found");

  const membership = getMembership(workspaceId, userId);
  if (!membership) throw new HttpError(404, "Workspace not found");
  if (minRole && !roleAtLeast(membership.role, minRole)) {
    throw new HttpError(403, "You do not have permission to do that");
  }
  return { workspace, role: membership.role };
}

export function requirePermission(
  workspaceId: string,
  userId: string,
  permission: Permission
): WorkspaceContext {
  const ctx = requireWorkspace(workspaceId, userId);
  if (!can(ctx.role, permission)) {
    throw new HttpError(403, "You do not have permission to do that");
  }
  return ctx;
}

/** Workspace access + project lookup, scoped to the workspace. */
export function requireProject(
  projectId: string,
  userId: string,
  minRole?: WorkspaceRole
): { project: Project } & WorkspaceContext {
  const project = getDb()
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .get(projectId) as Project | undefined;
  if (!project) throw new HttpError(404, "Project not found");
  const ctx = requireWorkspace(project.workspace_id, userId, minRole);
  return { project, ...ctx };
}

export interface TaskContext {
  task: Task;
  project: Project;
  role: WorkspaceRole;
  workspace: Workspace;
}

export function requireTask(taskId: string, userId: string): TaskContext {
  const task = getDb()
    .prepare(`SELECT * FROM tasks WHERE id = ?`)
    .get(taskId) as Task | undefined;
  if (!task) throw new HttpError(404, "Task not found");
  const { project, ...ctx } = requireProject(task.project_id, userId);
  return { task, project, ...ctx };
}

/** Can this user modify this specific task? (assigned-member rule) */
export function canModifyTask(
  ctx: TaskContext,
  userId: string
): { allowed: boolean; scope: "any" | "assigned" | "none" } {
  if (can(ctx.role, "task.update.any")) return { allowed: true, scope: "any" };
  if (ctx.task.assignee_id === userId && can(ctx.role, "task.update.assigned")) {
    return { allowed: true, scope: "assigned" };
  }
  return { allowed: false, scope: "none" };
}

export interface UserWorkspace extends Workspace {
  role: WorkspaceRole;
}

export function listUserWorkspaces(userId: string): UserWorkspace[] {
  return getDb()
    .prepare(
      `SELECT w.*, m.role FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id
       WHERE m.user_id = ?
       ORDER BY w.created_at ASC`
    )
    .all(userId) as UserWorkspace[];
}
