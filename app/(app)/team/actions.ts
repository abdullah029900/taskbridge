"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { SqliteError } from "better-sqlite3";
import { getDb } from "@/server/db";
import { newId } from "@/server/auth";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { getMembership, HttpError, requirePermission, requireTask } from "@/server/authz";
import { feedbackSchema, firstIssue } from "@/server/validators";
import { ACTIVITY_ACTION, logActivity } from "@/server/activity";
import { notify } from "@/server/notify";
import { FEEDBACK_DIMENSION_LABEL } from "@/lib/constants";
import type { ActionResult, FeedbackDimension } from "@/types";

/**
 * Team module server actions. Authorization happens here, never in the client.
 */

export interface PeerFeedbackInput {
  toUserId: string;
  /** Optional task context. When absent the rating is general feedback (unique per from/to/dimension with task_id NULL). */
  taskId?: string;
  dimension: FeedbackDimension;
  rating: number;
  comment: string;
}

const DUPLICATE_ERROR = "You already rated this dimension for this task";

export async function submitPeerFeedback(input: PeerFeedbackInput): Promise<ActionResult> {
  try {
    const parsed = feedbackSchema.parse(input);
    const user = await requireUser();

    const active = await getActiveWorkspace(user);
    if (!active) {
      return { ok: false, error: "No active workspace found. Create a workspace first." };
    }
    // Enforces OWNER/MANAGER/MEMBER only (VIEWER cannot rate).
    requirePermission(active.workspace.id, user.id, "feedback.create");

    if (parsed.toUserId === user.id) {
      return { ok: false, error: "You cannot rate yourself" };
    }

    const db = getDb();

    // Target must be a member of the actor's active workspace.
    const membership = getMembership(active.workspace.id, parsed.toUserId);
    if (!membership) {
      return { ok: false, error: "That person is not a member of this workspace" };
    }
    const targetName = (
      db
        .prepare(`SELECT name FROM users WHERE id = ?`)
        .get(parsed.toUserId) as { name: string } | undefined
    )?.name;

    const taskId = parsed.taskId && parsed.taskId.trim() !== "" ? parsed.taskId : null;
    if (taskId) {
      const taskCtx = requireTask(taskId, user.id);
      if (taskCtx.task.workspace_id !== active.workspace.id) {
        return { ok: false, error: "Task not found" };
      }
    }

    // One rating per task+from+to+dimension (general feedback: task_id NULL).
    const duplicate = taskId
      ? db
          .prepare(
            `SELECT 1 FROM peer_feedback
             WHERE task_id = ? AND from_user_id = ? AND to_user_id = ? AND dimension = ?`
          )
          .get(taskId, user.id, parsed.toUserId, parsed.dimension)
      : db
          .prepare(
            `SELECT 1 FROM peer_feedback
             WHERE task_id IS NULL AND from_user_id = ? AND to_user_id = ? AND dimension = ?`
          )
          .get(user.id, parsed.toUserId, parsed.dimension);
    if (duplicate) {
      return { ok: false, error: DUPLICATE_ERROR };
    }

    const id = newId();
    try {
      db.prepare(
        `INSERT INTO peer_feedback
           (id, workspace_id, task_id, from_user_id, to_user_id, dimension, rating, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        active.workspace.id,
        taskId,
        user.id,
        parsed.toUserId,
        parsed.dimension,
        parsed.rating,
        parsed.comment,
        new Date().toISOString()
      );
    } catch (err) {
      // SQLite UNIQUE(task_id, from, to, dimension) — catches task-scoped races.
      if (err instanceof SqliteError && err.code.startsWith("SQLITE_CONSTRAINT")) {
        return { ok: false, error: DUPLICATE_ERROR };
      }
      throw err;
    }

    notify({
      userId: parsed.toUserId,
      workspaceId: active.workspace.id,
      type: "FEEDBACK_RECEIVED",
      title: `New peer feedback from ${user.name}`,
      body: `${FEEDBACK_DIMENSION_LABEL[parsed.dimension]} — ${parsed.rating} of 5 stars`,
      link: `/team/${parsed.toUserId}`,
    });

    logActivity({
      workspaceId: active.workspace.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.FEEDBACK_SUBMITTED,
      entityType: "feedback",
      entityId: id,
      entityLabel: `${FEEDBACK_DIMENSION_LABEL[parsed.dimension]} feedback for ${targetName ?? "a teammate"}`,
      metadata: { dimension: parsed.dimension, rating: parsed.rating, toUserId: parsed.toUserId },
    });

    revalidatePath("/team");
    revalidatePath(`/team/${parsed.toUserId}`);
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("submitPeerFeedback failed", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
