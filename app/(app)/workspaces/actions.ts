"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { generateToken, hashToken, newId } from "@/server/auth";
import { requireUser } from "@/server/session";
import {
  HttpError,
  requirePermission,
} from "@/server/authz";
import { ACTIVITY_ACTION, logActivity } from "@/server/activity";
import { notify } from "@/server/notify";
import { createWorkspaceRecord, WORKSPACE_COOKIE } from "@/lib/workspace";
import { ROLE_LABEL } from "@/lib/constants";
import {
  firstIssue,
  inviteSchema,
  roleUpdateSchema,
  workspaceCreateSchema,
  workspaceUpdateSchema,
} from "@/server/validators";
import type { ActionResult, Invitation, WorkspaceMember, WorkspaceRole } from "@/types";

/**
 * Workspace server actions. Every action authenticates via requireUser and
 * authorizes via @/server/authz before touching data, logs activity and
 * revalidates the affected routes.
 */

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof z.ZodError) return { ok: false, error: firstIssue(error) };
  if (error instanceof HttpError) return { ok: false, error: error.message };
  console.error("[workspace action]", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

function revalidateWorkspaceViews(workspaceId?: string): void {
  revalidatePath("/workspaces");
  revalidatePath("/team");
  revalidatePath("/dashboard");
  if (workspaceId) revalidatePath(`/workspaces/${workspaceId}`);
}

export async function createWorkspaceAction(input: {
  name: string;
  description?: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const data = workspaceCreateSchema.parse(input);
    // Any authenticated user may create a workspace; the creator becomes its OWNER.
    const workspace = createWorkspaceRecord(user.id, data.name, data.description);
    revalidateWorkspaceViews(workspace.id);
    return { ok: true, data: { id: workspace.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function updateWorkspaceAction(
  workspaceId: string,
  input: { name?: string; description?: string }
): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = workspaceUpdateSchema.parse(input);
    const { workspace } = requirePermission(workspaceId, user.id, "workspace.update");

    const name = data.name ?? workspace.name;
    const description = data.description ?? workspace.description;
    getDb()
      .prepare(`UPDATE workspaces SET name = ?, description = ?, updated_at = ? WHERE id = ?`)
      .run(name, description, new Date().toISOString(), workspaceId);

    logActivity({
      workspaceId,
      actorId: user.id,
      action: ACTIVITY_ACTION.WORKSPACE_UPDATED,
      entityType: "workspace",
      entityId: workspaceId,
      entityLabel: name,
    });
    revalidateWorkspaceViews(workspaceId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteWorkspaceAction(workspaceId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    requirePermission(workspaceId, user.id, "workspace.delete");

    // Related rows (members, projects, tasks, …) are removed by FK cascades.
    getDb().prepare(`DELETE FROM workspaces WHERE id = ?`).run(workspaceId);

    // Drop the active-workspace cookie if it pointed at the deleted workspace.
    const jar = await cookies();
    if (jar.get(WORKSPACE_COOKIE)?.value === workspaceId) {
      jar.delete(WORKSPACE_COOKIE);
    }

    revalidateWorkspaceViews();
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function inviteMemberAction(
  workspaceId: string,
  input: { email: string; role: "MANAGER" | "MEMBER" | "VIEWER" }
): Promise<ActionResult<{ inviteUrl: string }>> {
  try {
    const user = await requireUser();
    const data = inviteSchema.parse(input);
    const { workspace } = requirePermission(workspaceId, user.id, "member.invite");
    const db = getDb();

    const targetUser = db
      .prepare(`SELECT id FROM users WHERE email = ?`)
      .get(data.email) as { id: string } | undefined;
    if (targetUser) {
      const member = db
        .prepare(`SELECT 1 AS x FROM workspace_members WHERE workspace_id = ? AND user_id = ?`)
        .get(workspaceId, targetUser.id);
      if (member) {
        return { ok: false, error: "This person is already a member of the workspace." };
      }
    }

    const pending = db
      .prepare(
        `SELECT 1 AS x FROM invitations
         WHERE workspace_id = ? AND email = ? AND status = 'PENDING' AND expires_at > ?`
      )
      .get(workspaceId, data.email, new Date().toISOString());
    if (pending) {
      return { ok: false, error: "An invitation for this email is already pending." };
    }

    const { token, tokenHash } = generateToken();
    db.prepare(
      `INSERT INTO invitations (id, workspace_id, email, role, token_hash, status, invited_by, expires_at, accepted_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'PENDING', ?, ?, NULL, ?)`
    ).run(
      newId(),
      workspaceId,
      data.email,
      data.role,
      tokenHash,
      user.id,
      new Date(Date.now() + INVITATION_TTL_MS).toISOString(),
      new Date().toISOString()
    );

    logActivity({
      workspaceId,
      actorId: user.id,
      action: ACTIVITY_ACTION.MEMBER_INVITED,
      entityType: "invitation",
      entityId: data.email,
      entityLabel: data.email,
      metadata: { role: data.role },
    });

    // In-app notification for existing users; the raw token only ever appears
    // in the link (the database stores its hash).
    if (targetUser) {
      notify({
        userId: targetUser.id,
        workspaceId,
        type: "INVITATION",
        title: `Invitation to join ${workspace.name}`,
        body: `${user.name} invited you to ${workspace.name} as ${ROLE_LABEL[data.role]}.`,
        link: `/workspaces?invite=${token}`,
      });
    }

    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    const inviteUrl = `${proto}://${host}/workspaces?invite=${token}`;
    // Dev mode: no mailer configured — surface the invite link to the inviter.
    console.log(`[dev] Invitation link for ${data.email} (${workspace.name}): ${inviteUrl}`);

    revalidateWorkspaceViews(workspaceId);
    return { ok: true, data: { inviteUrl } };
  } catch (error) {
    return fail(error);
  }
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const db = getDb();
    const invitation = db
      .prepare(`SELECT * FROM invitations WHERE id = ?`)
      .get(invitationId) as Invitation | undefined;
    if (!invitation) throw new HttpError(404, "Invitation not found");

    requirePermission(invitation.workspace_id, user.id, "member.invite");

    db.prepare(`UPDATE invitations SET status = 'REVOKED' WHERE id = ?`).run(invitationId);
    revalidateWorkspaceViews(invitation.workspace_id);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function acceptInvitationAction(
  token: string
): Promise<ActionResult<{ workspaceId: string }>> {
  try {
    const user = await requireUser();
    const db = getDb();
    const invitation = db
      .prepare(
        `SELECT * FROM invitations
         WHERE token_hash = ? AND status = 'PENDING' AND expires_at > ?`
      )
      .get(hashToken(token), new Date().toISOString()) as Invitation | undefined;

    if (!invitation) {
      return { ok: false, error: "This invitation is invalid or has expired." };
    }
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      return {
        ok: false,
        error: "This invitation was sent to a different email address. Sign in with the account it was sent to.",
      };
    }

    const alreadyMember = db
      .prepare(`SELECT 1 AS x FROM workspace_members WHERE workspace_id = ? AND user_id = ?`)
      .get(invitation.workspace_id, user.id);
    if (alreadyMember) {
      db.prepare(`UPDATE invitations SET status = 'ACCEPTED', accepted_at = ? WHERE id = ?`).run(
        new Date().toISOString(),
        invitation.id
      );
      return { ok: false, error: "You are already a member of this workspace." };
    }

    db.prepare(
      `INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(newId(), invitation.workspace_id, user.id, invitation.role, new Date().toISOString());
    db.prepare(`UPDATE invitations SET status = 'ACCEPTED', accepted_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      invitation.id
    );

    logActivity({
      workspaceId: invitation.workspace_id,
      actorId: user.id,
      action: ACTIVITY_ACTION.MEMBER_JOINED,
      entityType: "user",
      entityId: user.id,
      entityLabel: user.name,
    });

    revalidateWorkspaceViews(invitation.workspace_id);
    return { ok: true, data: { workspaceId: invitation.workspace_id } };
  } catch (error) {
    return fail(error);
  }
}

export async function joinByCodeAction(code: string): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireUser();
    const normalized = code.trim().toUpperCase();
    if (!normalized) return { ok: false, error: "Enter the invite code you were given." };

    const db = getDb();
    const workspace = db
      .prepare(`SELECT * FROM workspaces WHERE invite_code = ?`)
      .get(normalized) as { id: string; name: string } | undefined;
    if (!workspace) {
      return { ok: false, error: "That invite code is not valid. Check it and try again." };
    }

    const alreadyMember = db
      .prepare(`SELECT 1 AS x FROM workspace_members WHERE workspace_id = ? AND user_id = ?`)
      .get(workspace.id, user.id);
    if (alreadyMember) {
      return { ok: false, error: "You are already a member of this workspace." };
    }

    db.prepare(
      `INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at)
       VALUES (?, ?, ?, 'MEMBER', ?)`
    ).run(newId(), workspace.id, user.id, new Date().toISOString());

    logActivity({
      workspaceId: workspace.id,
      actorId: user.id,
      action: ACTIVITY_ACTION.MEMBER_JOINED,
      entityType: "user",
      entityId: user.id,
      entityLabel: user.name,
    });

    revalidateWorkspaceViews(workspace.id);
    return { ok: true, data: { id: workspace.id } };
  } catch (error) {
    return fail(error);
  }
}

export async function changeMemberRoleAction(input: {
  memberId: string;
  role: WorkspaceRole;
}): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = roleUpdateSchema.parse(input);
    const db = getDb();

    const member = db
      .prepare(`SELECT * FROM workspace_members WHERE id = ?`)
      .get(data.memberId) as WorkspaceMember | undefined;
    if (!member) throw new HttpError(404, "Member not found");

    const { workspace } = requirePermission(member.workspace_id, user.id, "member.role.update");

    if (member.user_id === workspace.owner_id) {
      return { ok: false, error: "The workspace owner's role cannot be changed." };
    }
    if (data.role === "OWNER") {
      return {
        ok: false,
        error: "A workspace has exactly one owner; ownership cannot be assigned here.",
      };
    }
    if (member.role === data.role) {
      return { ok: true };
    }

    const target = db
      .prepare(`SELECT name FROM users WHERE id = ?`)
      .get(member.user_id) as { name: string } | undefined;

    db.prepare(`UPDATE workspace_members SET role = ? WHERE id = ?`).run(data.role, data.memberId);

    logActivity({
      workspaceId: member.workspace_id,
      actorId: user.id,
      action: ACTIVITY_ACTION.ROLE_CHANGED,
      entityType: "member",
      entityId: member.user_id,
      entityLabel: target?.name ?? member.user_id,
      metadata: { from: member.role, to: data.role },
    });

    revalidateWorkspaceViews(member.workspace_id);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function removeMemberAction(memberId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const db = getDb();

    const member = db
      .prepare(`SELECT * FROM workspace_members WHERE id = ?`)
      .get(memberId) as WorkspaceMember | undefined;
    if (!member) throw new HttpError(404, "Member not found");

    const { workspace, role } = requirePermission(member.workspace_id, user.id, "member.remove");

    if (member.user_id === workspace.owner_id) {
      return { ok: false, error: "The workspace owner cannot be removed." };
    }
    if (role === "MANAGER" && member.role === "MANAGER") {
      return { ok: false, error: "Managers cannot remove other managers. Ask an owner." };
    }

    const target = db
      .prepare(`SELECT name FROM users WHERE id = ?`)
      .get(member.user_id) as { name: string } | undefined;

    // Membership removal also drops the user's project memberships in this
    // workspace's projects. Task assignments are kept for historical accuracy.
    db.prepare(
      `DELETE FROM project_members WHERE user_id = ? AND project_id IN
         (SELECT id FROM projects WHERE workspace_id = ?)`
    ).run(member.user_id, member.workspace_id);
    db.prepare(`DELETE FROM workspace_members WHERE id = ?`).run(memberId);

    logActivity({
      workspaceId: member.workspace_id,
      actorId: user.id,
      action: ACTIVITY_ACTION.MEMBER_REMOVED,
      entityType: "member",
      entityId: member.user_id,
      entityLabel: target?.name ?? member.user_id,
    });

    revalidateWorkspaceViews(member.workspace_id);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
