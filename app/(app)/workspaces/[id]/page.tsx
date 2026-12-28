import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Building2 } from "lucide-react";
import { requireUser } from "@/server/session";
import { getDb } from "@/server/db";
import { HttpError, can, requireWorkspace } from "@/server/authz";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { RoleBadge } from "@/components/layout/role-badge";
import { MembersTable, type MemberRow } from "@/app/(app)/workspaces/[id]/members-table";
import {
  InvitePanel,
  type PendingInvitationRow,
} from "@/app/(app)/workspaces/[id]/invite-panel";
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
      <PageHeader
        title={workspace.name}
        subtitle={`/${workspace.slug}${workspace.description ? ` — ${workspace.description}` : ""}`}
        actions={
          <div className="flex items-center gap-2">
            <RoleBadge role={role} />
          </div>
        }
      />

      <Card>
        <CardHeader
          title="Invite code"
          subtitle="Share this code so teammates can join the workspace themselves."
        />
        <CardBody>
          <InviteCodeCard inviteCode={workspace.invite_code} />
        </CardBody>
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

      {canInvite && (
        <Card>
          <CardHeader
            title="Invite people"
            subtitle="Send an invitation by email. Existing users are notified in-app."
          />
          <CardBody>
            <InvitePanel workspaceId={workspace.id} invitations={invitations} />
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
          <Card className="border-red-200">
            <CardHeader
              title={<span className="text-red-700">Danger zone</span>}
              subtitle="Irreversible actions for this workspace."
            />
            <CardBody>
              <DeleteWorkspaceCard workspaceId={workspace.id} workspaceName={workspace.name} />
            </CardBody>
          </Card>
        )}

        {!isOwner && (
          <Card className="xl:col-span-2">
            <CardBody className="flex items-center gap-3 text-sm text-slate-500">
              <Building2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              Workspace settings, invitations and member management are available to owners
              {canInvite ? " and managers (invitations)" : ""}. Your role:{" "}
              <RoleBadge role={role} />.
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
