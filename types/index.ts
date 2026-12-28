// Shared domain types used by server modules, server actions and UI.

export type WorkspaceRole = "OWNER" | "MANAGER" | "MEMBER" | "VIEWER";
export type ProjectStatus = "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "ARCHIVED";
export type ProjectPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TaskStatus = "BACKLOG" | "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "COMPLETED";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type FeedbackDimension = "QUALITY" | "RELIABILITY" | "COLLABORATION" | "COMMUNICATION";
export type NotificationType =
  | "TASK_ASSIGNED"
  | "TASK_STATUS_CHANGED"
  | "TASK_COMMENTED"
  | "PROJECT_ADDED"
  | "DEADLINE_APPROACHING"
  | "OVERDUE"
  | "INVITATION"
  | "FEEDBACK_RECEIVED";

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_color: string;
  email_verified: 0 | 1;
  created_at: string;
  updated_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  owner_id: string;
  invite_code: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  created_at: string;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  start_date: string | null;
  end_date: string | null;
  owner_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  workspace_id: string;
  project_id: string;
  title: string;
  description: string;
  assignee_id: string | null;
  created_by: string;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  actual_hours: number | null;
  position: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface TaskAttachment {
  id: string;
  task_id: string;
  uploaded_by: string;
  file_name: string;
  file_key: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  workspace_id: string | null;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  dedupe_key: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  workspace_id: string;
  project_id: string | null;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  entity_label: string;
  metadata: string;
  created_at: string;
}

export interface PeerFeedback {
  id: string;
  workspace_id: string;
  task_id: string | null;
  from_user_id: string;
  to_user_id: string;
  dimension: FeedbackDimension;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Invitation {
  id: string;
  workspace_id: string;
  email: string;
  role: Exclude<WorkspaceRole, "OWNER">;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  invited_by: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

/** Joined row: task + assignee/creator names for UI lists. */
export interface TaskWithPeople extends Task {
  assignee_name: string | null;
  assignee_color: string | null;
  creator_name: string;
  project_name: string;
  project_status: ProjectStatus;
  comment_count: number;
  attachment_count: number;
}

export interface MemberStats {
  userId: string;
  name: string;
  role: WorkspaceRole;
  assigned: number;
  completed: number;
  pending: number;
  overdue: number;
  projects: string[];
}

/** Standard result shape returned by server actions to clients. */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string };
