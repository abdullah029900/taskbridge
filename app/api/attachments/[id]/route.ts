import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/server/session";
import { can, HttpError, requireWorkspace } from "@/server/authz";
import { deleteFile, readFile } from "@/server/storage";
import { getDb } from "@/server/db";
import { ACTIVITY_ACTION, logActivity } from "@/server/activity";
import type { TaskAttachment } from "@/types";

/**
 * Attachment download + delete, addressed by attachment row id.
 *   GET    /api/attachments/[id] — streams the file with Content-Disposition
 *           (only workspace members; non-members get a 404).
 *   DELETE /api/attachments/[id] — OWNER/MANAGER or the original uploader.
 * Storage keys never appear in responses.
 */

interface AttachmentWithTask extends TaskAttachment {
  workspace_id: string;
  project_id: string;
}

function loadAttachment(id: string): AttachmentWithTask | null {
  const row = getDb()
    .prepare(
      `SELECT a.*, t.workspace_id AS workspace_id, t.project_id AS project_id
       FROM task_attachments a
       JOIN tasks t ON t.id = a.task_id
       WHERE a.id = ?`
    )
    .get(id) as AttachmentWithTask | undefined;
  return row ?? null;
}

function json(body: unknown, status: number) {
  return NextResponse.json(body, { status });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) return json({ ok: false, error: "Not authenticated" }, 401);

    const attachment = loadAttachment(id);
    if (!attachment) return json({ ok: false, error: "Attachment not found" }, 404);

    // Non-members receive a 404 (do not reveal the attachment's existence).
    requireWorkspace(attachment.workspace_id, user.id);

    const buffer = readFile(attachment.file_key);
    if (!buffer) return json({ ok: false, error: "File not found" }, 404);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": attachment.mime_type,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(attachment.file_name)}"`,
        "Content-Length": String(attachment.size_bytes),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return json({ ok: false, error: err.message }, err.status);
    }
    console.error("GET /api/attachments/[id] failed", err);
    return json({ ok: false, error: "Download failed. Please try again." }, 500);
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getSessionUser();
    if (!user) return json({ ok: false, error: "Not authenticated" }, 401);

    const attachment = loadAttachment(id);
    if (!attachment) return json({ ok: false, error: "Attachment not found" }, 404);

    const ctx = requireWorkspace(attachment.workspace_id, user.id);
    const allowed = can(ctx.role, "attachment.delete") || attachment.uploaded_by === user.id;
    if (!allowed) {
      return json(
        { ok: false, error: "You do not have permission to delete this file" },
        403
      );
    }

    deleteFile(attachment.file_key);
    getDb().prepare(`DELETE FROM task_attachments WHERE id = ?`).run(attachment.id);

    logActivity({
      workspaceId: attachment.workspace_id,
      projectId: attachment.project_id,
      actorId: user.id,
      action: ACTIVITY_ACTION.FILE_DELETED,
      entityType: "task",
      entityId: attachment.task_id,
      entityLabel: attachment.file_name,
    });

    revalidatePath(`/tasks/${attachment.task_id}`);
    revalidatePath("/tasks");

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) {
      return json({ ok: false, error: err.message }, err.status);
    }
    console.error("DELETE /api/attachments/[id] failed", err);
    return json({ ok: false, error: "Delete failed. Please try again." }, 500);
  }
}
