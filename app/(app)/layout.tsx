import { redirect } from "next/navigation";
import { requireUser } from "@/server/session";
import { sweepDeadlineNotifications } from "@/server/notify";
import {
  countUnreadNotifications,
  getActiveWorkspace,
  listWorkspacesWithRole,
} from "@/lib/workspace";
import { WorkspaceProvider } from "@/components/layout/workspace-context";
import { AppShell } from "@/components/layout/app-shell";

/**
 * Authenticated app shell: collapsible fixed sidebar (desktop), sticky topbar
 * with workspace breadcrumb / task search / notifications / account menu, and
 * the 1440px content container. Workspace + role are provided to client
 * components through context.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const active = await getActiveWorkspace(user);

  if (!active) {
    // getActiveWorkspace provisions a default workspace, so this is
    // defensive only — re-entering the shell resolves it.
    redirect("/workspaces");
  }

  // Generate deadline/overdue notifications for the active workspace.
  // Idempotent per task per day (dedupe keys) — safe on every page load.
  sweepDeadlineNotifications(active.workspace.id);

  const workspaces = listWorkspacesWithRole(user.id);
  const unreadCount = countUnreadNotifications(user.id);

  return (
    <WorkspaceProvider
      value={{
        user,
        workspace: active.workspace,
        role: active.role,
        workspaces,
        unreadCount,
      }}
    >
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
