"use client";

import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useWorkspaceContext } from "@/components/layout/workspace-context";
import { crumbFor } from "@/components/layout/nav-items";

/**
 * Topbar breadcrumb: active workspace name followed by the current section.
 * Derived from the pathname — detail pages resolve to their parent section.
 */
export function Breadcrumb() {
  const pathname = usePathname();
  const { workspace } = useWorkspaceContext();

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2">
      <span className="hidden truncate text-[13px] font-medium text-secondary sm:inline">
        {workspace.name}
      </span>
      <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 sm:inline" aria-hidden />
      <span className="truncate text-sm font-medium text-slate-900">{crumbFor(pathname)}</span>
    </nav>
  );
}
