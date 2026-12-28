import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/server/session";
import { can, HttpError, requireTask } from "@/server/authz";
import { putFile } from "@/server/storage";
import { getDb } from "@/server/db";
import { newId } from "@/server/auth";
import { ACTIVITY_ACTION, logActivity } from "@/server/activity";

/**
 * POST /api/attachments — multipart form upload.
 * Contract (consumed by components/attachments/attachment-section.tsx):
 *   request:  FormData { taskId: string, file: File }
 *   response: { ok: true, data: { id, fileName, sizeBytes, mimeType } }
 *             | { ok: false, error } with 400/401/403/404
 * Storage keys never reach the client; attachments are addressed by row id.
 */

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return json({ ok: false, error: "Not authenticated" }, 401);

    const form = await req.formData();
    const taskId = form.get("taskId");
    const file = form.get("file");

    if (typeof taskId !== "string" || taskId.trim() === "") {
      return json({ ok: false, error: "taskId is required" }, 400);
    }
    if (!file || typeof file === "string") {
      return json({ ok: false, error: "A file is required" }, 400);
    }
    const upload = file as File;
    if (upload.size === 0) {
      return json({ ok: false, error: "Empty files are not allowed" }, 400);
    }
    if (!upload.name || upload.name.trim() === "") {
      return json({ ok: false, error: "The file must have a name" }, 400);
    }

    // Task-scoped workspace authorization (non-members get a 404).
    const ctx = requireTask(taskId, user.id);
    if (!can(ctx.role, "attachment.upload")) {
      return json({ ok: false, error: "You do not have permission to upload files" }, 403);
    }

    // putFile enforces the 10 MB limit and the ALLOWED_MIME allowlist.
    let stored: { fileKey: string; sizeBytes: number };
    try {
      stored = putFile(upload.name, upload.type, Buffer.from(await upload.arrayBuffer()));
    } catch (err) {
      return json(
        { ok: false, error: err instanceof Error ? err.message : "File rejected" },
        400
      );
    }

    const id = newId();
    getDb()
      .prepare(
        `INSERT INTO task_attachments
           (id, task_id, uploaded_by, file_name, file_key, mime_type, size_bytes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        taskId,
        user.id,
        upload.name,
        stored.fileKey,
        upload.type,
        stored.sizeBytes,
        new Date().toISOString()
      );

    logActivity({
      workspaceId: ctx.task.workspace_id,
      projectId: ctx.task.project_id,
      actorId: user.id,
      action: ACTIVITY_ACTION.FILE_UPLOADED,
      entityType: "task",
      entityId: taskId,
      entityLabel: upload.name,
    });

    revalidatePath(`/tasks/${taskId}`);
    revalidatePath("/tasks");

    return NextResponse.json({
      ok: true,
      data: {
        id,
        fileName: upload.name,
        sizeBytes: stored.sizeBytes,
        mimeType: upload.type,
      },
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return json({ ok: false, error: err.message }, err.status);
    }
    console.error("POST /api/attachments failed", err);
    return json({ ok: false, error: "Upload failed. Please try again." }, 500);
  }
}
