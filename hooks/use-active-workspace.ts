"use client";

import { useRouter } from "next/navigation";
import { useWorkspaceContext } from "@/components/layout/workspace-context";
import { WORKSPACE_COOKIE } from "@/lib/constants";

/**
 * Read/switch the active workspace from client components.
 * The choice persists via the `tb_ws` cookie; router.refresh() re-renders
 * server components with the new workspace scope.
 */
export function useActiveWorkspace() {
  const { workspace, workspaces, role } = useWorkspaceContext();
  const router = useRouter();

  const setWorkspace = (id: string) => {
    document.cookie = `${WORKSPACE_COOKIE}=${id}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  };

  return { ws: workspace, workspaces, role, setWorkspace };
}
