"use client";

import { createContext, useContext } from "react";
import type { User, Workspace, WorkspaceRole } from "@/types";
import type { WorkspaceWithRole } from "@/lib/workspace";

export interface WorkspaceContextValue {
  user: User;
  workspace: Workspace;
  role: WorkspaceRole;
  workspaces: WorkspaceWithRole[];
  unreadCount: number;
}

const WorkspaceCtx = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  value,
  children,
}: {
  value: WorkspaceContextValue;
  children: React.ReactNode;
}) {
  return <WorkspaceCtx.Provider value={value}>{children}</WorkspaceCtx.Provider>;
}

export function useWorkspaceContext(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceCtx);
  if (!ctx) {
    throw new Error("useWorkspaceContext must be used within <WorkspaceProvider>");
  }
  return ctx;
}
