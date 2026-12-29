import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutGrid, Table2, UserPlus, Users } from "lucide-react";
import { requireUser } from "@/server/session";
import { getActiveWorkspace } from "@/lib/workspace";
import { can } from "@/server/authz";
import { getDb } from "@/server/db";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonStyles } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { MemberCard, RoleBadge, type MemberCardData } from "@/components/team/member-card";
import { ROLE_LABEL } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";

/**
 * Team page — workspace members with basic task aggregates. Visible to every
 * workspace member (including viewers); personal stats are the viewer's own,
 * others' basic stats are visible for collaboration. Supports ?role= filter
 * pills, ?q= name/email search and a grid/table view toggle.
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

const ROLE_FILTERS: Array<{ value: WorkspaceRole | "all"; label: string }> = [
  { value: "all", label: "All roles" },
  { value: "OWNER", label: "Owner" },
  { value: "MANAGER", label: "Manager" },
  { value: "MEMBER", label: "Member" },
  { value: "VIEWER", label: "Viewer" },
];

export default async function TeamPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const first = (key: string) => {
    const v = sp[key];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const memberParam = first("member");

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

  // Filters: ?role= (exact workspace role), ?q= (name or email substring), ?view=.
  const rawRole = first("role");
  const roleFilter = ROLE_FILTERS.some((f) => f.value === rawRole)
    ? (rawRole as WorkspaceRole | "all")
    : "all";
  const q = first("q").trim().toLowerCase();
  const view: "grid" | "table" = first("view") === "table" ? "table" : "grid";

  const roleCounts: Record<string, number> = { all: memberCount };
  for (const m of members) roleCounts[m.role] = (roleCounts[m.role] ?? 0) + 1;

  const filtered = members
    .filter((m) => (roleFilter === "all" ? true : m.role === roleFilter))
    .filter((m) =>
      q ? m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) : true
    );

  /** Builds an href preserving the other filter params. */
  const teamHref = (opts: { role?: WorkspaceRole | "all"; q?: string; view?: "grid" | "table" }) => {
    const params = new URLSearchParams();
    const r = opts.role ?? roleFilter;
    const query = opts.q ?? q;
    const v = opts.view ?? view;
    if (r !== "all") params.set("role", r);
    if (query) params.set("q", query);
    if (v === "table") params.set("view", "table");
    const qs = params.toString();
    return qs ? `/team?${qs}` : "/team";
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Team"
        subtitle={`${memberCount} ${memberCount === 1 ? "member" : "members"} in ${workspace.name}`}
        actions={
          <>
            {/* Grid / Table view toggle */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-container p-1">
              <Link
                href={teamHref({ view: "grid" })}
                aria-current={view === "grid" ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
                  view === "grid"
                    ? "bg-surface text-slate-900 shadow-sm"
                    : "text-secondary hover:text-slate-900"
                )}
              >
                <LayoutGrid className="h-4 w-4" aria-hidden />
                Grid
              </Link>
              <Link
                href={teamHref({ view: "table" })}
                aria-current={view === "table" ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
                  view === "table"
                    ? "bg-surface text-slate-900 shadow-sm"
                    : "text-secondary hover:text-slate-900"
                )}
              >
                <Table2 className="h-4 w-4" aria-hidden />
                Table
              </Link>
            </div>
            {/* Invites are managed on the workspace page (real invitation flow) */}
            <Link
              href={`/workspaces/${workspace.id}`}
              className={buttonStyles("primary", "sm")}
            >
              <UserPlus className="h-4 w-4" aria-hidden />
              Invite member
            </Link>
          </>
        }
      />

      {/* Search + role filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-3 shadow-[var(--shadow-card)]">
        <form action="/team" method="get" className="relative flex w-full items-center sm:w-72">
          {roleFilter !== "all" && <input type="hidden" name="role" value={roleFilter} />}
          {view === "table" && <input type="hidden" name="view" value="table" />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="Search team members by name or email"
            placeholder="Search by name or email..."
            className="h-9 w-full rounded-md border border-border-subtle bg-surface py-1.5 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </form>
        <nav className="flex flex-wrap items-center gap-2" aria-label="Filter members by role">
          {ROLE_FILTERS.filter((f) => f.value === "all" || roleCounts[f.value]).map((f) => {
            const isActive = f.value === roleFilter;
            return (
              <Link
                key={f.value}
                href={teamHref({ role: f.value })}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium transition-colors duration-150",
                  isActive
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-canvas text-secondary hover:bg-surface-container hover:text-slate-900"
                )}
              >
                {f.label}
                <span className={cn("text-xs tabular-nums", isActive ? "opacity-70" : "opacity-60")}>
                  {f.value === "all" ? roleCounts.all : (roleCounts[f.value] ?? 0)}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      {memberCount <= 1 ? (
        <EmptyState
          icon={Users}
          title="It's just you here"
          description="Invite teammates from workspace settings to start collaborating and see their contribution here."
          action={
            <Link href={`/workspaces/${workspace.id}`} className={buttonStyles("primary", "md")}>
              Invite teammates
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members match"
          description={
            q
              ? `No team member name or email matches "${q}".`
              : "No members have this role yet."
          }
          action={
            <Link href="/team" className={buttonStyles("secondary", "sm")}>
              Clear filters
            </Link>
          }
        />
      ) : view === "table" ? (
        <TeamTable members={filtered} />
      ) : (
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => (
            <MemberCard key={m.userId} member={m} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Stitch table view: member, role, assigned, completed, overdue. */
function TeamTable({ members }: { members: MemberCardData[] }) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-border-subtle bg-surface shadow-[var(--shadow-card)]">
      <table className="w-full border-collapse text-left">
        <thead className="border-b border-border-subtle bg-canvas">
          <tr>
            {["Member", "Role", "Assigned", "Completed", "Overdue"].map((h, i) => (
              <th key={h} scope="col" className={cn("px-4 py-3", i === 4 && "text-right")}>
                <span className="text-xs font-medium uppercase tracking-wider text-secondary">
                  {h}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {members.map((m) => (
            <tr key={m.userId} className="transition-colors duration-150 hover:bg-canvas">
              <td className="px-4 py-3">
                <Link href={`/team/${m.userId}`} className="group flex items-center gap-3">
                  <Avatar name={m.name} color={m.avatarColor} size="md" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-900 group-hover:text-primary">
                      {m.name}
                    </span>
                    <span className="block truncate text-xs text-secondary">{m.email}</span>
                  </span>
                </Link>
              </td>
              <td className="px-4 py-3">
                <RoleBadge role={m.role} />
              </td>
              <td className="px-4 py-3 text-[13px] tabular-nums text-slate-900">{m.assigned}</td>
              <td className="px-4 py-3 text-[13px] tabular-nums text-success">{m.completed}</td>
              <td
                className={cn(
                  "px-4 py-3 text-right text-[13px] tabular-nums",
                  m.overdue > 0 ? "text-error" : "text-slate-900"
                )}
              >
                {m.overdue}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
