import { getDb } from "@/server/db";
import { newId } from "@/server/auth";

/**
 * Append-only audit trail. Rows are only ever INSERTed by the server —
 * ordinary users have no action that can create/update/delete them (the UI
 * exposes a read-only view; the PostgreSQL deployment additionally restricts
 * this with RLS/grants, see migrations/0001_taskbridge_init.sql).
 */

export const ACTIVITY_ACTION = {
  WORKSPACE_CREATED: "workspace.created",
  WORKSPACE_UPDATED: "workspace.updated",
  MEMBER_INVITED: "member.invited",
  MEMBER_JOINED: "member.joined",
  MEMBER_REMOVED: "member.removed",
  ROLE_CHANGED: "member.role_changed",
  PROJECT_CREATED: "project.created",
  PROJECT_UPDATED: "project.updated",
  PROJECT_ARCHIVED: "project.archived",
  TASK_CREATED: "task.created",
  TASK_UPDATED: "task.updated",
  TASK_ASSIGNED: "task.assigned",
  TASK_STATUS_CHANGED: "task.status_changed",
  TASK_DEADLINE_CHANGED: "task.deadline_changed",
  TASK_DELETED: "task.deleted",
  TASK_COMMENTED: "task.commented",
  FILE_UPLOADED: "file.uploaded",
  FILE_DELETED: "file.deleted",
  FEEDBACK_SUBMITTED: "feedback.submitted",
} as const;

export interface ActivityInput {
  workspaceId: string;
  projectId?: string | null;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel?: string;
  metadata?: Record<string, unknown>;
}

export function logActivity(input: ActivityInput): void {
  getDb()
    .prepare(
      `INSERT INTO activity_logs
         (id, workspace_id, project_id, actor_id, action, entity_type, entity_id, entity_label, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      newId(),
      input.workspaceId,
      input.projectId ?? null,
      input.actorId,
      input.action,
      input.entityType,
      input.entityId,
      input.entityLabel ?? "",
      JSON.stringify(input.metadata ?? {}),
      new Date().toISOString()
    );
}
