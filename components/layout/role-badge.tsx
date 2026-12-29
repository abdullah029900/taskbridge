import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "@/lib/constants";
import type { WorkspaceRole } from "@/types";

const ROLE_BADGE_CLASS: Record<WorkspaceRole, string> = {
  OWNER: "bg-primary-container text-on-primary-container",
  MANAGER: "bg-info-container text-on-info-container",
  MEMBER: "bg-secondary-container text-on-secondary-container",
  VIEWER: "bg-surface-container text-secondary",
};

export function RoleBadge({
  role,
  className,
}: {
  role: WorkspaceRole;
  className?: string;
}) {
  return (
    <Badge className={cn(ROLE_BADGE_CLASS[role], className)}>{ROLE_LABEL[role]}</Badge>
  );
}
