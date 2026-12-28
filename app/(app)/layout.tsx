import { redirect } from "next/navigation";
import { requireUser } from "@/server/session";
import { sweepDeadlineNotifications } from "@/server/notify";
import {
  countUnreadNotifications,
  getActiveWorkspace,
  listWorkspacesWithRole,
} from "@/lib/workspace";
import { WorkspaceProvider } from "@/components/layout/workspace-context";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

/**
 * Authenticated app shell: fixed sidebar (desktop), sticky topbar with
 * workspace switcher / notifications / user menu, and the main content area.
 * Workspace + role are provided to client components through context.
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
      <div className="min-h-screen bg-canvas">
        <Sidebar />
        <div className="lg:pl-[260px]">
          <Topbar />
          <main>
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
          </main>
        </div>
      </div>
    </WorkspaceProvider>
  );
}
