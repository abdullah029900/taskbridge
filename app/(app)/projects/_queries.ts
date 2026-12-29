import { getDb } from "@/server/db";
import type { MemberOption, ProjectOption } from "@/components/tasks/types";
import type { Project, ProjectStatus, WorkspaceRole } from "@/types";

/**
 * Workspace/project lookups used by the projects pages and the task module
 * (member + project options for filters and form dialogs). All queries are
 * single statements with aggregated subqueries.
 */

export interface ProjectListRow extends Project {
  owner_name: string;
  owner_color: string;
  total_tasks: number;
  completed_tasks: number;
  member_count: number;
}

export interface ProjectMemberUser {
  user_id: string;
  name: string;
  avatar_color: string;
  /** Role on the project: MANAGER | MEMBER. */
  project_role: "MANAGER" | "MEMBER";
  /** Role in the workspace (for context in the members card). */
  ws_role: WorkspaceRole;
}

export interface MemberAvatar {
  user_id: string;
  name: string;
  avatar_color: string;
}

/**
 * Projects of a workspace with per-project aggregates.
 * Archived projects are excluded unless `status === "ARCHIVED"` is requested.
 * `q` filters by project name or description (case-insensitive substring).
 */
export function listProjectsWithStats(
  workspaceId: string,
  status?: ProjectStatus,
  q?: string
): ProjectListRow[] {
  const clauses: string[] = [
    status === undefined
      ? "p.workspace_id = ? AND p.status != 'ARCHIVED'"
      : "p.workspace_id = ? AND p.status = ?",
  ];
  const params: unknown[] = status === undefined ? [workspaceId] : [workspaceId, status];
  if (q && q.trim()) {
    const like = `%${q.trim().replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    clauses.push("(p.name LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  return getDb()
    .prepare(
      `SELECT
         p.*,
         u.name AS owner_name, u.avatar_color AS owner_color,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS total_tasks,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'COMPLETED') AS completed_tasks,
         (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count
       FROM projects p
       JOIN users u ON u.id = p.owner_id
       WHERE ${clauses.join(" AND ")}
       ORDER BY p.created_at DESC, p.id DESC`
    )
    .all(...params) as ProjectListRow[];
}

export function projectStatusCounts(
  workspaceId: string
): Record<ProjectStatus, number> {
  const rows = getDb()
    .prepare(
      `SELECT status, COUNT(*) AS c FROM projects WHERE workspace_id = ? GROUP BY status`
    )
    .all(workspaceId) as Array<{ status: ProjectStatus; c: number }>;
  const out: Record<ProjectStatus, number> = {
    PLANNING: 0,
    ACTIVE: 0,
    ON_HOLD: 0,
    COMPLETED: 0,
    ARCHIVED: 0,
  };
  for (const r of rows) out[r.status] = r.c;
  return out;
}

/** Project members joined with user info and their workspace role. */
export function listProjectMembers(
  projectId: string,
  workspaceId: string
): ProjectMemberUser[] {
  return getDb()
    .prepare(
      `SELECT
         pm.user_id, pm.role AS project_role,
         u.name, u.avatar_color,
         wm.role AS ws_role
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       LEFT JOIN workspace_members wm ON wm.user_id = pm.user_id AND wm.workspace_id = ?
       WHERE pm.project_id = ?
       ORDER BY CASE pm.role WHEN 'MANAGER' THEN 0 ELSE 1 END, u.name ASC`
    )
    .all(workspaceId, projectId) as ProjectMemberUser[];
}

/** Is this user a project manager (project_members role MANAGER)? */
export function isProjectManager(projectId: string, userId: string): boolean {
  const row = getDb()
    .prepare(
      `SELECT 1 AS ok FROM project_members
       WHERE project_id = ? AND user_id = ? AND role = 'MANAGER'`
    )
    .get(projectId, userId);
  return !!row;
}

/** Member avatars grouped per project (for project cards). */
export function memberAvatarsByProject(workspaceId: string): Map<string, MemberAvatar[]> {
  const rows = getDb()
    .prepare(
      `SELECT pm.project_id, u.id AS user_id, u.name, u.avatar_color
       FROM project_members pm
       JOIN projects p ON p.id = pm.project_id
       JOIN users u ON u.id = pm.user_id
       WHERE p.workspace_id = ?
       ORDER BY pm.created_at ASC`
    )
    .all(workspaceId) as Array<{ project_id: string } & MemberAvatar>;
  const map = new Map<string, MemberAvatar[]>();
  for (const r of rows) {
    const list = map.get(r.project_id) ?? [];
    list.push({ user_id: r.user_id, name: r.name, avatar_color: r.avatar_color });
    map.set(r.project_id, list);
  }
  return map;
}

/** All workspace members (for filters, selects and member pickers). */
export function listWorkspaceMemberOptions(workspaceId: string): MemberOption[] {
  return getDb()
    .prepare(
      `SELECT u.id, u.name, u.avatar_color, wm.role
       FROM workspace_members wm
       JOIN users u ON u.id = wm.user_id
       WHERE wm.workspace_id = ?
       ORDER BY CASE wm.role WHEN 'OWNER' THEN 0 WHEN 'MANAGER' THEN 1 WHEN 'MEMBER' THEN 2 ELSE 3 END, u.name ASC`
    )
    .all(workspaceId) as MemberOption[];
}

/** Projects of a workspace as picker options (includes archived). */
export function listProjectOptions(workspaceId: string): ProjectOption[] {
  return getDb()
    .prepare(
      `SELECT id, name FROM projects WHERE workspace_id = ? ORDER BY name ASC`
    )
    .all(workspaceId) as ProjectOption[];
}
