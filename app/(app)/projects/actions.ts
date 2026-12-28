"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { newId } from "@/server/auth";
import { requireUser } from "@/server/session";
import {
  HttpError,
  can,
  requirePermission,
  requireProject,
} from "@/server/authz";
import { logActivity, ACTIVITY_ACTION } from "@/server/activity";
import { notify } from "@/server/notify";
import {
  projectCreateSchema,
  projectUpdateSchema,
  firstIssue,
} from "@/server/validators";
import { isProjectManager } from "./_queries";
import type { ActionResult, WorkspaceRole } from "@/types";

/**
 * Project mutations. Authorization is enforced server-side on every action:
 * create requires `project.create` in the target workspace, update/archive
 * require `project.update` / `project.archive` (project managers may update
 * their own projects even without the workspace-level permission).
 */

const nowISO = () => new Date().toISOString();

const projectUpdateInputSchema = projectUpdateSchema.extend({
  projectId: z.string().min(1, "Project is required"),
  /** Members added with the project-manager role (dialog extension). */
  addManagerIds: z.array(z.string()).optional(),
});

function dateOrNull(value: string | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  return value === "" ? null : value;
}

/** Workspace members keyed by user id (only real members pass validation). */
function fetchWorkspaceMembers(
  workspaceId: string
): Map<string, WorkspaceRole> {
  const rows = getDb()
    .prepare(
      `SELECT user_id, role FROM workspace_members WHERE workspace_id = ?`
    )
    .all(workspaceId) as Array<{ user_id: string; role: WorkspaceRole }>;
  return new Map(rows.map((r) => [r.user_id, r.role]));
}

function revalidateProject(projectId: string): void {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
}

export async function createProject(
  input: z.infer<typeof projectCreateSchema>
): Promise<ActionResult<{ projectId: string }>> {
  try {
    const user = await requireUser();
    const data = projectCreateSchema.parse(input);

    const { workspace } = requirePermission(
      data.workspaceId,
      user.id,
      "project.create"
    );

    const members = fetchWorkspaceMembers(workspace.id);
    // The creator is always added as a project manager below — never twice.
    const memberIds = data.memberIds.filter(
      (id) => members.has(id) && id !== user.id
    );
    const managerIds = data.managerIds.filter(
      (id) => members.has(id) && id !== user.id && !memberIds.includes(id)
    );

    const db = getDb();
    const now = nowISO();
    const projectId = newId();

    const insertProject = db.transaction(() => {
      db.prepare(
        `INSERT INTO projects
           (id, workspace_id, name, description, status, priority, start_date, end_date,
            owner_id, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        projectId,
        workspace.id,
        data.name,
        data.description,
        data.status,
        data.priority,
        dateOrNull(data.startDate) ?? null,
        dateOrNull(data.endDate) ?? null,
        user.id,
        user.id,
        now,
        now
      );
      // The creator always joins as a project manager.
      db.prepare(
        `INSERT INTO project_members (id, project_id, user_id, role, created_at)
         VALUES (?, ?, ?, 'MANAGER', ?)`
      ).run(newId(), projectId, user.id, now);
      const insertMember = db.prepare(
        `INSERT INTO project_members (id, project_id, user_id, role, created_at)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const id of memberIds) {
        insertMember.run(newId(), projectId, id, "MEMBER", now);
      }
      for (const id of managerIds) {
        insertMember.run(newId(), projectId, id, "MANAGER", now);
      }
    });
    insertProject();

    logActivity({
      workspaceId: workspace.id,
      projectId,
      actorId: user.id,
      action: ACTIVITY_ACTION.PROJECT_CREATED,
      entityType: "project",
      entityId: projectId,
      entityLabel: data.name,
      metadata: { status: data.status, priority: data.priority },
    });

    const addedIds = [user.id, ...memberIds, ...managerIds];
    for (const memberId of addedIds) {
      if (memberId === user.id) continue;
      notify({
        userId: memberId,
        workspaceId: workspace.id,
        type: "PROJECT_ADDED",
        title: `Added to project: ${data.name}`,
        body: `${user.name} added you to the project "${data.name}".`,
        link: `/projects/${projectId}`,
      });
    }

    revalidateProject(projectId);
    return { ok: true, data: { projectId } };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("createProject failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function updateProject(
  input: z.infer<typeof projectUpdateInputSchema>
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = projectUpdateInputSchema.parse(input);

    const { project, workspace, role } = requireProject(
      data.projectId,
      user.id
    );
    const allowed =
      can(role, "project.update") || isProjectManager(project.id, user.id);
    if (!allowed) {
      throw new HttpError(403, "You do not have permission to do that");
    }

    const db = getDb();
    const now = nowISO();
    const changed: string[] = [];
    const sets: string[] = [];
    const params: unknown[] = [];

    if (data.name !== undefined && data.name !== project.name) {
      sets.push("name = ?");
      params.push(data.name);
      changed.push("name");
    }
    if (data.description !== undefined && data.description !== project.description) {
      sets.push("description = ?");
      params.push(data.description);
      changed.push("description");
    }
    if (data.priority !== undefined && data.priority !== project.priority) {
      sets.push("priority = ?");
      params.push(data.priority);
      changed.push("priority");
    }
    if (data.status !== undefined && data.status !== project.status) {
      sets.push("status = ?");
      params.push(data.status);
      changed.push("status");
    }
    const startDate = dateOrNull(data.startDate);
    if (startDate !== undefined && startDate !== project.start_date) {
      sets.push("start_date = ?");
      params.push(startDate);
      changed.push("start_date");
    }
    const endDate = dateOrNull(data.endDate);
    if (endDate !== undefined && endDate !== project.end_date) {
      sets.push("end_date = ?");
      params.push(endDate);
      changed.push("end_date");
    }

    // ── Membership changes (validated against workspace membership) ──
    const workspaceMembers = fetchWorkspaceMembers(workspace.id);
    const currentMembers = db
      .prepare(`SELECT user_id, role FROM project_members WHERE project_id = ?`)
      .all(project.id) as Array<{ user_id: string; role: string }>;
    const currentIds = new Set(currentMembers.map((m) => m.user_id));

    const removeIds = (data.removeMemberIds ?? []).filter((id) =>
      currentIds.has(id)
    );
    const addMemberIds = (data.addMemberIds ?? []).filter(
      (id) => workspaceMembers.has(id) && !currentIds.has(id) && !removeIds.includes(id)
    );
    const addManagerIds = (data.addManagerIds ?? []).filter(
      (id) => workspaceMembers.has(id) && !currentIds.has(id) && !removeIds.includes(id)
    );

    const runUpdate = db.transaction(() => {
      if (sets.length > 0) {
        params.push(now, project.id);
        db.prepare(
          `UPDATE projects SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`
        ).run(...params);
      }
      const removeStmt = db.prepare(
        `DELETE FROM project_members WHERE project_id = ? AND user_id = ?`
      );
      for (const id of removeIds) removeStmt.run(project.id, id);
      const insertStmt = db.prepare(
        `INSERT INTO project_members (id, project_id, user_id, role, created_at)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const id of addMemberIds) insertStmt.run(newId(), project.id, id, "MEMBER", now);
      for (const id of addManagerIds) insertStmt.run(newId(), project.id, id, "MANAGER", now);
    });
    runUpdate();

    const nextName = data.name ?? project.name;
    const metadata: Record<string, unknown> = {};
    if (changed.length > 0) {
      metadata.changed = changed;
      if (changed.includes("name")) {
        metadata.nameFrom = project.name;
        metadata.nameTo = data.name;
      }
    }
    if (removeIds.length > 0) metadata.membersRemoved = removeIds.length;
    if (addMemberIds.length + addManagerIds.length > 0) {
      metadata.membersAdded = addMemberIds.length + addManagerIds.length;
    }

    if (
      changed.length > 0 ||
      removeIds.length > 0 ||
      addMemberIds.length > 0 ||
      addManagerIds.length > 0
    ) {
      logActivity({
        workspaceId: workspace.id,
        projectId: project.id,
        actorId: user.id,
        action: ACTIVITY_ACTION.PROJECT_UPDATED,
        entityType: "project",
        entityId: project.id,
        entityLabel: nextName,
        metadata,
      });
    }

    for (const id of addMemberIds) {
      notify({
        userId: id,
        workspaceId: workspace.id,
        type: "PROJECT_ADDED",
        title: `Added to project: ${nextName}`,
        body: `${user.name} added you to the project "${nextName}".`,
        link: `/projects/${project.id}`,
      });
    }
    for (const id of addManagerIds) {
      notify({
        userId: id,
        workspaceId: workspace.id,
        type: "PROJECT_ADDED",
        title: `Added to project: ${nextName}`,
        body: `${user.name} added you to the project "${nextName}" as a project manager.`,
        link: `/projects/${project.id}`,
      });
    }

    revalidateProject(project.id);
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("updateProject failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export async function archiveProject(projectId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    if (!projectId || typeof projectId !== "string") {
      throw new HttpError(400, "Project is required");
    }
    const { project, workspace, role } = requireProject(projectId, user.id);
    if (!can(role, "project.archive")) {
      throw new HttpError(403, "You do not have permission to do that");
    }
    if (project.status === "ARCHIVED") {
      throw new HttpError(409, "Project is already archived");
    }

    const db = getDb();
    db.prepare(
      `UPDATE projects SET status = 'ARCHIVED', updated_at = ? WHERE id = ?`
    ).run(nowISO(), project.id);

    logActivity({
      workspaceId: workspace.id,
      projectId: project.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.PROJECT_ARCHIVED,
      entityType: "project",
      entityId: project.id,
      entityLabel: project.name,
      metadata: { from: project.status, to: "ARCHIVED" },
    });

    revalidateProject(project.id);
    return { ok: true };
  } catch (err) {
    if (err instanceof HttpError) return { ok: false, error: err.message };
    if (err instanceof z.ZodError) return { ok: false, error: firstIssue(err) };
    console.error("archiveProject failed:", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}
