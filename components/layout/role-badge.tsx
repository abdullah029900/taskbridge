import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "@/lib/constants";
import type { WorkspaceRole } from "@/types";

const ROLE_BADGE_CLASS: Record<WorkspaceRole, string> = {
  OWNER: "bg-brand-50 text-brand-700 border-brand-200",
  MANAGER: "bg-violet-50 text-violet-700 border-violet-200",
  MEMBER: "bg-slate-100 text-slate-600 border-slate-200",
  VIEWER: "bg-slate-50 text-slate-500 border-slate-200",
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
