"use client";

import { useRouter } from "next/navigation";
import { Bell, ChevronDown, LogOut, Settings } from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { Avatar } from "@/components/ui/avatar";
import { Dropdown, DropdownItem, DropdownSeparator } from "@/components/ui/dropdown";
import { useWorkspaceContext } from "@/components/layout/workspace-context";

/** Avatar account menu: identity header, settings, notifications and logout. */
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
          className="flex items-center gap-1 rounded-full p-0.5 transition-colors duration-150 hover:bg-surface-container"
        >
          <Avatar name={user.name} color={user.avatar_color} size="sm" />
          <ChevronDown className="hidden h-4 w-4 text-secondary sm:block" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center gap-2.5 px-2 pb-2 pt-1">
            <Avatar name={user.name} color={user.avatar_color} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-secondary">{user.email}</p>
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
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm text-error transition-colors duration-150 hover:bg-error-container"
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
