"use client";

import Link from "next/link";
import { Check, ChevronsUpDown, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useActiveWorkspace } from "@/hooks/use-active-workspace";
import { Dropdown, DropdownSeparator } from "@/components/ui/dropdown";
import { ROLE_LABEL } from "@/lib/constants";

/**
 * Workspace switcher in the topbar. Switching writes the tb_ws cookie and
 * refreshes the server tree; "Manage workspaces" links to the workspaces page.
 */
export function WorkspaceSwitcher() {
  const { ws, workspaces, setWorkspace } = useActiveWorkspace();

  return (
    <Dropdown
      widthClass="w-64"
      align="start"
      trigger={(open) => (
        <button
          type="button"
          aria-label="Switch workspace"
          aria-expanded={open}
          className="flex h-9 max-w-[190px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 sm:max-w-[260px]"
        >
          <span className="truncate">{ws?.name ?? "No workspace"}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <>
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Your workspaces
          </p>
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
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    active ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-50"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{w.name}</span>
                    <span className="block text-xs text-slate-400">{ROLE_LABEL[w.role]}</span>
                  </span>
                  {active && <Check className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />}
                </button>
              );
            })}
          </div>
          <DropdownSeparator />
          <Link
            href="/workspaces"
            onClick={close}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Settings className="h-4 w-4 text-slate-400" aria-hidden />
            Manage workspaces
          </Link>
        </>
      )}
    </Dropdown>
  );
}
