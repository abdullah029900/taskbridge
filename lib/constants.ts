import type {
  FeedbackDimension,
  NotificationType,
  ProjectPriority,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
} from "@/types";

// ── Roles ────────────────────────────────────────────────────────────
export const WORKSPACE_ROLES: WorkspaceRole[] = ["OWNER", "MANAGER", "MEMBER", "VIEWER"];
export const ROLE_LABEL: Record<WorkspaceRole, string> = {
  OWNER: "Workspace Owner",
  MANAGER: "Project Manager",
  MEMBER: "Team Member",
  VIEWER: "Viewer",
};
const roleRank: Record<WorkspaceRole, number> = { VIEWER: 0, MEMBER: 1, MANAGER: 2, OWNER: 3 };

/**
 * Permission matrix — the single source of truth for authorization.
 * `can()` in server/authz.ts enforces this server-side on EVERY mutation.
 */
export type Permission =
  | "workspace.update"
  | "workspace.delete"
  | "member.invite"
  | "member.role.update"
  | "member.remove"
  | "project.create"
  | "project.update"
  | "project.archive"
  | "task.create"
  | "task.update.any"
  | "task.update.assigned"
  | "task.delete"
  | "comment.create"
  | "attachment.upload"
  | "attachment.delete"
  | "feedback.create"
  | "analytics.view"
  | "activity.view";

export const PERMISSIONS: Record<Permission, WorkspaceRole[]> = {
  "workspace.update": ["OWNER"],
  "workspace.delete": ["OWNER"],
  "member.invite": ["OWNER", "MANAGER"],
  "member.role.update": ["OWNER"],
  "member.remove": ["OWNER", "MANAGER"],
  "project.create": ["OWNER", "MANAGER"],
  "project.update": ["OWNER", "MANAGER"],
  "project.archive": ["OWNER", "MANAGER"],
  "task.create": ["OWNER", "MANAGER"],
  "task.update.any": ["OWNER", "MANAGER"],
  "task.update.assigned": ["OWNER", "MANAGER", "MEMBER"],
  "task.delete": ["OWNER", "MANAGER"],
  "comment.create": ["OWNER", "MANAGER", "MEMBER"],
  "attachment.upload": ["OWNER", "MANAGER", "MEMBER"],
  "attachment.delete": ["OWNER", "MANAGER"],
  "feedback.create": ["OWNER", "MANAGER", "MEMBER"],
  "analytics.view": ["OWNER", "MANAGER"],
  "activity.view": ["OWNER", "MANAGER"],
};

export function roleAtLeast(role: WorkspaceRole, min: WorkspaceRole): boolean {
  return roleRank[role] >= roleRank[min];
}

// ── Task statuses (kanban order) ─────────────────────────────────────
export const TASK_STATUSES: TaskStatus[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "COMPLETED",
];
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  BACKLOG: "Backlog",
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  COMPLETED: "Completed",
};
/** Tailwind classes per status — used by badges and kanban columns. */
export const TASK_STATUS_CLASS: Record<TaskStatus, string> = {
  BACKLOG: "bg-slate-100 text-slate-600 border-slate-200",
  TODO: "bg-sky-50 text-sky-700 border-sky-200",
  IN_PROGRESS: "bg-indigo-50 text-indigo-700 border-indigo-200",
  IN_REVIEW: "bg-amber-50 text-amber-700 border-amber-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

// ── Priorities ───────────────────────────────────────────────────────
export const TASK_PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
export const TASK_PRIORITY_LABEL: Record<TaskPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};
export const TASK_PRIORITY_CLASS: Record<TaskPriority, string> = {
  LOW: "bg-slate-100 text-slate-600 border-slate-200",
  MEDIUM: "bg-sky-50 text-sky-700 border-sky-200",
  HIGH: "bg-orange-50 text-orange-700 border-orange-200",
  URGENT: "bg-red-50 text-red-700 border-red-200",
};
export const PROJECT_PRIORITIES: ProjectPriority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
export const PROJECT_PRIORITY_LABEL: Record<ProjectPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};

// ── Project statuses ─────────────────────────────────────────────────
export const PROJECT_STATUSES: ProjectStatus[] = [
  "PLANNING",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "ARCHIVED",
];
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  PLANNING: "Planning",
  ACTIVE: "Active",
  ON_HOLD: "On Hold",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
};
export const PROJECT_STATUS_CLASS: Record<ProjectStatus, string> = {
  PLANNING: "bg-violet-50 text-violet-700 border-violet-200",
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ON_HOLD: "bg-amber-50 text-amber-700 border-amber-200",
  COMPLETED: "bg-sky-50 text-sky-700 border-sky-200",
  ARCHIVED: "bg-slate-100 text-slate-600 border-slate-200",
};

// ── Feedback dimensions ──────────────────────────────────────────────
export const FEEDBACK_DIMENSIONS: FeedbackDimension[] = [
  "QUALITY",
  "RELIABILITY",
  "COLLABORATION",
  "COMMUNICATION",
];
export const FEEDBACK_DIMENSION_LABEL: Record<FeedbackDimension, string> = {
  QUALITY: "Work quality",
  RELIABILITY: "Reliability",
  COLLABORATION: "Collaboration",
  COMMUNICATION: "Communication",
};

// ── Notifications ────────────────────────────────────────────────────
export const NOTIFICATION_TYPE_LABEL: Record<NotificationType, string> = {
  TASK_ASSIGNED: "Task assigned",
  TASK_STATUS_CHANGED: "Status changed",
  TASK_COMMENTED: "New comment",
  PROJECT_ADDED: "Added to project",
  DEADLINE_APPROACHING: "Deadline approaching",
  OVERDUE: "Task overdue",
  INVITATION: "Invitation",
  FEEDBACK_RECEIVED: "Peer feedback",
};

// ── Contribution Intelligence methodology (shown in the UI) ──────────
export const CONTRIBUTION_METHODOLOGY = {
  workload: {
    title: "Workload",
    formula: "assigned tasks + estimated hours, shown as a share of the team total",
    note: "Workload is context, not performance. A high share may simply mean the member was assigned more work.",
  },
  completion: {
    title: "Completion",
    formula: "completed tasks ÷ assigned tasks (excluding cancelled backlog items)",
    note: "Completion depends heavily on workload mix and task difficulty; never read it alone as effort.",
  },
  timeliness: {
    title: "Timeliness",
    formula: "on-time rate = completed before due date ÷ completed tasks with a due date; plus overdue count and average cycle time",
    note: "Tasks without a due date are excluded from the on-time rate rather than counted as failures.",
  },
  feedback: {
    title: "Peer feedback",
    formula: "average 1–5 rating across 4 dimensions (quality, reliability, collaboration, communication)",
    note: "Subjective by nature. Small sample sizes are flagged instead of being averaged away.",
  },
  disclaimer:
    "TaskBridge deliberately does NOT compute a single 'productivity score'. Each metric is shown separately because blending them hides trade-offs and invites gaming.",
} as const;

// ── Misc ─────────────────────────────────────────────────────────────
export const SESSION_COOKIE = "tb_session";
export const SESSION_TTL_DAYS = 30;
export const TOKEN_TTL_MINUTES = 60;
/** Cookie holding the user's preferred active workspace id (set client-side). */
export const WORKSPACE_COOKIE = "tb_ws";
export const AVATAR_COLORS = [
  "#4f46e5", "#0891b2", "#059669", "#d97706", "#dc2626",
  "#7c3aed", "#db2777", "#2563eb", "#65a30d", "#ea580c",
];
export const APP_NAME = "TaskBridge";
