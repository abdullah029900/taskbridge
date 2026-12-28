import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, BarChart3 } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { getDb } from "@/server/db";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { MemberCard, type MemberCardData } from "@/components/team/member-card";
import type { WorkspaceRole } from "@/types";

/**
 * Team page — workspace members with basic task aggregates. Visible to every
 * workspace member (including viewers); personal stats are the viewer's own,
 * others' basic stats are visible for collaboration.
 */

interface MemberRow {
  user_id: string;
  role: WorkspaceRole;
  joined_at: string;
  name: string;
  email: string;
  avatar_color: string;
}

interface AggRow {
  assignee_id: string;
  assigned: number;
  completed: number;
  pending: number;
  overdue: number;
}

interface ProjectRow {
  user_id: string;
  project_id: string;
  project_name: string;
}

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<{ member?: string }>;
}) {
  const { member: memberParam } = await searchParams;
  const user = await requireUser();
  const active = await getActiveWorkspace(user);
  if (!active) {
    return (
      <div>
        <PageHeader title="Team" />
        <EmptyState
          icon={Users}
          title="No workspace yet"
          description="Create a workspace first, then invite teammates to collaborate."
          action={
            <Link href="/workspaces" className={buttonStyles("primary", "md")}>
              Go to workspaces
            </Link>
          }
        />
      </div>
    );
  }

  const { workspace, role } = active;
  const db = getDb();

  const memberRows = db
    .prepare(
      `SELECT m.user_id, m.role, m.created_at AS joined_at, u.name, u.email, u.avatar_color
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.workspace_id = ?
       ORDER BY CASE m.role
                  WHEN 'OWNER' THEN 0 WHEN 'MANAGER' THEN 1 WHEN 'MEMBER' THEN 2 ELSE 3 END,
                u.name COLLATE NOCASE`
    )
    .all(workspace.id) as MemberRow[];

  const aggRows = db
    .prepare(
      `SELECT assignee_id,
              COUNT(*) AS assigned,
              SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
              SUM(CASE WHEN status != 'COMPLETED' THEN 1 ELSE 0 END) AS pending,
              SUM(CASE WHEN status != 'COMPLETED' AND due_date IS NOT NULL
                        AND date(due_date) < date('now') THEN 1 ELSE 0 END) AS overdue
       FROM tasks
       WHERE workspace_id = ? AND assignee_id IS NOT NULL
       GROUP BY assignee_id`
    )
    .all(workspace.id) as AggRow[];

  const projectRows = db
    .prepare(
      `SELECT pm.user_id, p.id AS project_id, p.name AS project_name
       FROM project_members pm
       JOIN projects p ON p.id = pm.project_id
       WHERE p.workspace_id = ? AND p.status != 'ARCHIVED'
       ORDER BY p.name COLLATE NOCASE`
    )
    .all(workspace.id) as ProjectRow[];

  const aggByUser = new Map(aggRows.map((r) => [r.assignee_id, r]));

  // Deep link: /team?member=<id> jumps straight to the member detail page.
  if (memberParam && memberRows.some((m) => m.user_id === memberParam)) {
    redirect(`/team/${memberParam}`);
  }

  const projectsByUser = new Map<string, Array<{ id: string; name: string }>>();
  for (const p of projectRows) {
    const list = projectsByUser.get(p.user_id) ?? [];
    list.push({ id: p.project_id, name: p.project_name });
    projectsByUser.set(p.user_id, list);
  }

  const members: MemberCardData[] = memberRows.map((m) => {
    const agg = aggByUser.get(m.user_id);
    return {
      userId: m.user_id,
      name: m.name,
      email: m.email,
      avatarColor: m.avatar_color,
      role: m.role,
      joinedAt: m.joined_at,
      assigned: agg?.assigned ?? 0,
      completed: agg?.completed ?? 0,
      pending: agg?.pending ?? 0,
      overdue: agg?.overdue ?? 0,
      projects: projectsByUser.get(m.user_id) ?? [],
    };
  });

  const memberCount = members.length;
  const canViewAnalytics = can(role, "analytics.view");

  return (
    <div>
      <PageHeader
        title="Team"
        subtitle={`${memberCount} ${memberCount === 1 ? "member" : "members"} in ${workspace.name}`}
        actions={
          canViewAnalytics ? (
            <Link href="/analytics" className={buttonStyles("secondary", "sm")}>
              <BarChart3 className="h-3.5 w-3.5" />
              View contribution analytics
            </Link>
          ) : null
        }
      />

      {memberCount <= 1 ? (
        <EmptyState
          icon={Users}
          title="It's just you here"
          description="Invite teammates from workspace settings to start collaborating and see their contribution here."
          action={
            <Link href="/workspaces" className={buttonStyles("primary", "md")}>
              Open workspace settings
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {members.map((m) => (
            <MemberCard key={m.userId} member={m} />
          ))}
        </div>
      )}
    </div>
  );
}
