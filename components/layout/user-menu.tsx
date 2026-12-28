"use client";

import { useRouter } from "next/navigation";
import { Bell, ChevronDown, LogOut, Settings } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { Avatar } from "@/components/ui/avatar";
import { Dropdown, DropdownItem, DropdownSeparator } from "@/components/ui/dropdown";
import { useWorkspaceContext } from "@/components/layout/workspace-context";

/** Avatar + name menu with settings, notifications and logout (form action). */
export function UserMenu() {
  const router = useRouter();
  const { user } = useWorkspaceContext();

  return (
    <Dropdown
      trigger={(open) => (
        <button
          type="button"
          aria-label="Account menu"
          aria-expanded={open}
          className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-1.5 shadow-sm transition-colors hover:bg-slate-50"
        >
          <Avatar name={user.name} color={user.avatar_color} size="sm" />
          <span className="hidden max-w-[140px] truncate text-sm font-medium text-slate-700 sm:block">
            {user.name}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-2.5 px-2.5 pb-2 pt-1.5">
            <Avatar name={user.name} color={user.avatar_color} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-400">{user.email}</p>
            </div>
          </div>
          <DropdownSeparator />
          <DropdownItem
            onClick={() => {
              close();
              router.push("/settings");
            }}
          >
            <Settings className="h-4 w-4 text-slate-400" aria-hidden />
            Settings
          </DropdownItem>
          <DropdownItem
            onClick={() => {
              close();
              router.push("/notifications");
            }}
          >
            <Bell className="h-4 w-4 text-slate-400" aria-hidden />
            Notifications
          </DropdownItem>
          <DropdownSeparator />
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Log out
            </button>
          </form>
        </>
      )}
    </Dropdown>
  );
}
