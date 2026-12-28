import { cookies } from "next/headers";
import { getDb } from "@/server/db";
import { newId } from "@/server/auth";
import { logActivity } from "@/server/activity";
import { slugify } from "@/lib/utils";
import { WORKSPACE_COOKIE } from "@/lib/constants";
import type { User, Workspace, WorkspaceRole } from "@/types";

/**
 * Active-workspace resolution.
 *
 * The preferred workspace id lives in the `tb_ws` cookie (set client-side by
 * the workspace switcher — server components cannot write cookies). If the
 * cookie is missing or stale we fall back to the user's first membership.
 * If the user has no workspace at all we provision their default one.
 */

export { WORKSPACE_COOKIE };

export interface ActiveWorkspace {
  workspace: Workspace;
  role: WorkspaceRole;
}

export interface WorkspaceWithRole extends Workspace {
  role: WorkspaceRole;
}

function randomCode(len = 8): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function uniqueSlug(base: string): string {
  const db = getDb();
  const root = slugify(base);
  let slug = root;
  let n = 1;
  while (db.prepare(`SELECT 1 FROM workspaces WHERE slug = ?`).get(slug)) {
    n++;
    slug = `${root}-${n}`;
  }
  return slug;
}

/** Create a workspace with its OWNER membership. Used by actions + default provisioning. */
export function createWorkspaceRecord(
  userId: string,
  name: string,
  description = ""
): Workspace {
  const db = getDb();
  const now = new Date().toISOString();
  const workspace: Workspace = {
    id: newId(),
    name,
    slug: uniqueSlug(name),
    description,
    owner_id: userId,
    invite_code: randomCode(),
    created_at: now,
    updated_at: now,
  };
  db.prepare(
    `INSERT INTO workspaces (id, name, slug, description, owner_id, invite_code, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    workspace.id,
    workspace.name,
    workspace.slug,
    workspace.description,
    workspace.owner_id,
    workspace.invite_code,
    workspace.created_at,
    workspace.updated_at
  );
  db.prepare(
    `INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at)
     VALUES (?, ?, ?, 'OWNER', ?)`
  ).run(newId(), workspace.id, userId, now);
  logActivity({
    workspaceId: workspace.id,
    actorId: userId,
    action: "workspace.created",
    entityType: "workspace",
    entityId: workspace.id,
    entityLabel: name,
  });
  return workspace;
}

/** Resolve the workspace the user is currently operating in. */
export async function getActiveWorkspace(user: User): Promise<ActiveWorkspace | null> {
  const db = getDb();
  const jar = await cookies();
  const preferred = jar.get(WORKSPACE_COOKIE)?.value;

  if (preferred) {
    const row = db
      .prepare(
        `SELECT w.*, m.role FROM workspaces w
         JOIN workspace_members m ON m.workspace_id = w.id AND m.user_id = ?
         WHERE w.id = ?`
      )
      .get(user.id, preferred) as WorkspaceWithRole | undefined;
    if (row) return { workspace: row, role: row.role };
  }

  const first = db
    .prepare(
      `SELECT w.*, m.role FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id AND m.user_id = ?
       ORDER BY m.created_at ASC LIMIT 1`
    )
    .get(user.id) as WorkspaceWithRole | undefined;
  if (first) return { workspace: first, role: first.role };

  // No membership at all → provision the user's default workspace.
  const created = createWorkspaceRecord(user.id, `${user.name}'s Workspace`);
  return { workspace: created, role: "OWNER" };
}

export function listWorkspacesWithRole(userId: string): WorkspaceWithRole[] {
  return getDb()
    .prepare(
      `SELECT w.*, m.role FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id
       WHERE m.user_id = ?
       ORDER BY m.created_at ASC`
    )
    .all(userId) as WorkspaceWithRole[];
}

export function countUnreadNotifications(userId: string): number {
  const row = getDb()
    .prepare(`SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL`)
    .get(userId) as { c: number };
  return row.c;
}
