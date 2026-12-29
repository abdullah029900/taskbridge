"use client";

import Link from "next/link";
import { Check, ChevronsUpDown, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useActiveWorkspace } from "@/hooks/use-active-workspace";
import { Dropdown, DropdownSeparator } from "@/components/ui/dropdown";
import { ROLE_LABEL } from "@/lib/constants";

/**
 * Workspace switcher. Lives in the sidebar (below the brand header) and in the
 * mobile drawer; switching writes the tb_ws cookie and refreshes the server
 * tree. Collapses to an icon tile when the sidebar is collapsed.
 */
export function WorkspaceSwitcher({ collapsed = false }: { collapsed?: boolean }) {
  const { ws, workspaces, setWorkspace } = useActiveWorkspace();

  const name = ws?.name ?? "No workspace";
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join("") || "W";

  return (
    <Dropdown
      widthClass="w-64"
      align="start"
      trigger={(open) => (
        <button
          type="button"
          aria-label="Switch workspace"
          aria-expanded={open}
          title={collapsed ? name : undefined}
          className={cn(
            "flex w-full items-center gap-2 rounded-md border border-border-subtle bg-canvas py-2 transition-colors duration-150 hover:bg-surface-container",
            collapsed ? "justify-center border-transparent bg-transparent px-0 hover:border-border-subtle hover:bg-surface-container" : "px-2.5"
          )}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-primary-container text-[11px] font-semibold text-on-primary-container">
            {initials}
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate text-left text-[13px] font-medium text-slate-900">
                {name}
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            </>
          )}
        </button>
      )}
    >
      {(close) => (
        <>
          <p className="px-1 pb-1 pt-1 text-xs font-medium text-secondary">Workspaces</p>
          <div className="max-h-72 overflow-y-auto">
            {workspaces.map((w) => {
              const active = w.id === ws?.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    setWorkspace(w.id);
                    close();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors duration-150",
                    active
                      ? "bg-primary-container/50 text-slate-900"
                      : "text-slate-900 hover:bg-canvas"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{w.name}</span>
                    <span className="block text-xs text-secondary">{ROLE_LABEL[w.role]}</span>
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden />}
                </button>
              );
            })}
          </div>
          <DropdownSeparator />
          <Link
            href="/workspaces"
            onClick={close}
            className="flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] font-medium text-primary transition-colors duration-150 hover:bg-canvas"
          >
            <Settings className="h-4 w-4" aria-hidden />
            Manage workspaces
          </Link>
        </>
      )}
    </Dropdown>
  );
}
