"use client";

import { MobileNav } from "@/components/layout/mobile-nav";
import { WorkspaceSwitcher } from "@/components/layout/workspace-switcher";
import { NotificationBell } from "@/components/layout/notification-bell";
import { UserMenu } from "@/components/layout/user-menu";

/** Sticky application topbar (right of the fixed sidebar on desktop). */
export function Topbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <MobileNav />
        <WorkspaceSwitcher />
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <NotificationBell />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
