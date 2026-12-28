import { getDb } from "@/server/db";
import type { TaskPriority, TaskStatus, TaskWithPeople } from "@/types";

/**
 * Task list queries shared by /tasks (board + table) and the project detail
 * page. Always a single JOIN statement with subquery counts — no N+1.
 */

export interface TaskListFilters {
  projectId?: string;
  assigneeId?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  q?: string;
}

export interface TaskQueryOptions {
  limit?: number;
  offset?: number;
  /** "board" groups by kanban status order; "recent" is newest first. */
  order?: "board" | "recent";
}

const SELECT_TASKS = `
  SELECT
    t.id, t.workspace_id, t.project_id, t.title, t.description, t.assignee_id,
    t.created_by, t.status, t.priority, t.start_date, t.due_date,
    t.estimated_hours, t.actual_hours, t.position, t.completed_at,
    t.created_at, t.updated_at,
    a.name AS assignee_name, a.avatar_color AS assignee_color,
    c.name AS creator_name,
    p.name AS project_name, p.status AS project_status,
    (SELECT COUNT(*) FROM task_comments tc WHERE tc.task_id = t.id) AS comment_count,
    (SELECT COUNT(*) FROM task_attachments ta WHERE ta.task_id = t.id) AS attachment_count
  FROM tasks t
  LEFT JOIN users a ON a.id = t.assignee_id
  JOIN users c ON c.id = t.created_by
  JOIN projects p ON p.id = t.project_id
`;

const BOARD_ORDER = `CASE t.status
    WHEN 'BACKLOG' THEN 0
    WHEN 'TODO' THEN 1
    WHEN 'IN_PROGRESS' THEN 2
    WHEN 'IN_REVIEW' THEN 3
    ELSE 4
  END ASC, t.position ASC, t.created_at ASC`;

function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, (m) => `\\${m}`);
}

function buildWhere(
  workspaceId: string,
  f: TaskListFilters
): { clause: string; params: unknown[] } {
  const parts = ["t.workspace_id = ?"];
  const params: unknown[] = [workspaceId];
  if (f.projectId) {
    parts.push("t.project_id = ?");
    params.push(f.projectId);
  }
  if (f.assigneeId) {
    parts.push("t.assignee_id = ?");
    params.push(f.assigneeId);
  }
  if (f.priority) {
    parts.push("t.priority = ?");
    params.push(f.priority);
  }
  if (f.status) {
    parts.push("t.status = ?");
    params.push(f.status);
  }
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    parts.push("(t.title LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  return { clause: parts.join(" AND "), params };
}

export function queryTasks(
  workspaceId: string,
  filters: TaskListFilters = {},
  opts: TaskQueryOptions = {}
): TaskWithPeople[] {
  const { clause, params } = buildWhere(workspaceId, filters);
  const order =
    opts.order === "recent" ? "t.created_at DESC, t.id DESC" : BOARD_ORDER;
  const limit = opts.limit ?? -1;
  const offset = opts.offset ?? 0;
  return getDb()
    .prepare(`${SELECT_TASKS} WHERE ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as TaskWithPeople[];
}

export function countTasks(
  workspaceId: string,
  filters: TaskListFilters = {}
): number {
  const { clause, params } = buildWhere(workspaceId, filters);
  const row = getDb()
    .prepare(`SELECT COUNT(*) AS c FROM tasks t WHERE ${clause}`)
    .get(...params) as { c: number };
  return row.c;
}
