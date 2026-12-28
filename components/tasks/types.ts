import type { WorkspaceRole } from "@/types";

/** Lightweight member descriptor passed to client components (selects, filters). */
export interface MemberOption {
  id: string;
  name: string;
  avatar_color: string;
  role: WorkspaceRole;
}

/** Lightweight project descriptor passed to client components (selects, filters). */
export interface ProjectOption {
  id: string;
  name: string;
}
