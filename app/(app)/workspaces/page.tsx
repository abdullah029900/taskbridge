import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Users } from "lucide-react";
import { requireUser } from "@/server/session";
import { getDb } from "@/server/db";
import { hashToken } from "@/server/auth";
import { fmtDate } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { RoleBadge } from "@/components/layout/role-badge";
import {
  AcceptInvitationCard,
  WorkspaceListActions,
  type PendingInvite,
} from "@/app/(app)/workspaces/workspace-dialogs";

export const metadata: Metadata = { title: "Workspaces" };

interface WorkspaceCardRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  role: WorkspaceRole;
  member_count: number;
  created_at: string;
}

/** Resolve a pending invitation from the ?invite= token, if any. */
async function loadPendingInvite(
  token: string | undefined,
  email: string
): Promise<PendingInvite | null> {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT i.email, i.role, i.status, i.expires_at,
              w.id AS workspace_id, w.name AS workspace_name
       FROM invitations i JOIN workspaces w ON w.id = i.workspace_id
       WHERE i.token_hash = ?`
    )
    .get(hashToken(token)) as
    | {
        email: string;
        role: PendingInvite["role"];
        status: string;
        expires_at: string;
        workspace_id: string;
        workspace_name: string;
      }
    | undefined;

  // The email check lives in the action too — this is only for display.
  if (
    !row ||
    row.status !== "PENDING" ||
    row.expires_at <= new Date().toISOString() ||
    row.email.toLowerCase() !== email.toLowerCase()
  ) {
    return null;
  }

  return {
    token,
    workspaceId: row.workspace_id,
    workspaceName: row.workspace_name,
    role: row.role,
  };
}

export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const invite = await loadPendingInvite(params.invite, user.email);

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT w.id, w.name, w.slug, w.description, m.role, w.created_at,
              (SELECT COUNT(*) FROM workspace_members wm WHERE wm.workspace_id = w.id) AS member_count
       FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id AND m.user_id = ?
       ORDER BY m.created_at ASC`
    )
    .all(user.id) as WorkspaceCardRow[];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspaces"
        subtitle="Every workspace you own or belong to. Switch between them from the top bar."
        actions={<WorkspaceListActions />}
      />

      {invite && <AcceptInvitationCard invite={invite} />}

      {rows.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No workspaces yet"
          description="Create your first workspace to start organizing projects and inviting teammates."
          action={<WorkspaceListActions />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <Link key={row.id} href={`/workspaces/${row.id}`} className="group block">
              <Card className="h-full p-5 transition-shadow group-hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50">
                    <Building2 className="h-5 w-5 text-brand-600" aria-hidden />
                  </div>
                  <RoleBadge role={row.role} />
                </div>
                <h2 className="mt-3.5 text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                  {row.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">/{row.slug}</p>
                <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">
                  {row.description || "No description yet."}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" aria-hidden />
                    {row.member_count} {row.member_count === 1 ? "member" : "members"}
                  </span>
                  <span>Created {fmtDate(row.created_at)}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
