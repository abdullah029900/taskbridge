import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Building2 } from "lucide-react";
import { requireUser } from "@/server/session";
import { getDb } from "@/server/db";
import { HttpError, can, requireWorkspace } from "@/server/authz";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { MembersTable, type MemberRow } from "@/app/(app)/workspaces/[id]/members-table";
import {
  InvitePanel,
  type PendingInvitationRow,
} from "@/app/(app)/workspaces/[id]/invite-panel";
import { RoleToneBadge } from "@/app/(app)/workspaces/workspace-dialogs";
import {
  DeleteWorkspaceCard,
  InviteCodeCard,
  WorkspaceSettingsForm,
} from "@/app/(app)/workspaces/[id]/settings-panel";

export const metadata: Metadata = { title: "Workspace details" };

export default async function WorkspaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  let workspace, role;
  try {
    ({ workspace, role } = requireWorkspace(id, user.id));
  } catch (error) {
    if (error instanceof HttpError) notFound();
    throw error;
  }

  const db = getDb();
  const members = db
    .prepare(
      `SELECT m.id, m.user_id, m.role, m.created_at, u.name, u.email, u.avatar_color
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.workspace_id = ?
       ORDER BY CASE m.role WHEN 'OWNER' THEN 0 WHEN 'MANAGER' THEN 1 WHEN 'MEMBER' THEN 2 ELSE 3 END, u.name ASC`
    )
    .all(id) as MemberRow[];

  const invitations = db
    .prepare(
      `SELECT i.id, i.email, i.role, i.expires_at, inviter.name AS invited_by_name
       FROM invitations i
       JOIN users inviter ON inviter.id = i.invited_by
       WHERE i.workspace_id = ? AND i.status = 'PENDING' AND i.expires_at > ?
       ORDER BY i.created_at DESC`
    )
    .all(id, new Date().toISOString()) as PendingInvitationRow[];

  const isOwner = role === "OWNER";
  const canInvite = can(role, "member.invite");

  return (
    <div className="space-y-6">
      {/* Header card */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={workspace.name} size="lg" />
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-bold tracking-[-0.015em] text-slate-900">
                {workspace.name}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-secondary">
                <span className="text-slate-400">/{workspace.slug}</span>
                <span aria-hidden>·</span>
                <span className="tabular-nums">
                  {members.length} {members.length === 1 ? "member" : "members"}
                </span>
                <span aria-hidden>·</span>
                <span>
                  Join code{" "}
                  <span className="font-mono font-medium tracking-[0.08em] text-slate-700">
                    {workspace.invite_code}
                  </span>
                </span>
                {workspace.description && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="min-w-0 truncate">{workspace.description}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <RoleToneBadge role={role} />
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`Members (${members.length})`}
          subtitle="People with access to this workspace."
        />
        <CardBody className="p-0">
          <MembersTable
            members={members}
            ownerId={workspace.owner_id}
            currentRole={role}
            currentUserId={user.id}
          />
        </CardBody>
      </Card>

      {canInvite ? (
        <Card>
          <CardHeader
            title="Invite people"
            subtitle="Send an invitation by email or share the join code. Existing users are notified in-app."
          />
          <CardBody>
            <InvitePanel
              workspaceId={workspace.id}
              inviteCode={workspace.invite_code}
              invitations={invitations}
            />
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Invite code"
            subtitle="Share this code so teammates can join the workspace themselves."
          />
          <CardBody>
            <InviteCodeCard inviteCode={workspace.invite_code} />
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {isOwner && (
          <Card>
            <CardHeader
              title="Workspace settings"
              subtitle="Rename the workspace or update its description."
            />
            <CardBody>
              <WorkspaceSettingsForm
                workspaceId={workspace.id}
                initialName={workspace.name}
                initialDescription={workspace.description}
              />
            </CardBody>
          </Card>
        )}

        {isOwner && (
          <DeleteWorkspaceCard workspaceId={workspace.id} workspaceName={workspace.name} />
        )}

        {!isOwner && (
          <Card className="xl:col-span-2">
            <CardBody className="flex items-center gap-3 text-sm text-secondary">
              <Building2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              Workspace settings, invitations and member management are available to owners
              {canInvite ? " and managers (invitations)" : ""}. Your role:{" "}
              <RoleToneBadge role={role} />.
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
