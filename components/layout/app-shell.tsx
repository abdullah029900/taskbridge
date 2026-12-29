"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

/**
 * Client shell for the authenticated app: owns the collapsible-sidebar state
 * (240px expanded / 64px collapsed per the design spec) and lays out the
 * fixed sidebar, sticky topbar and the 1440px content container.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)} />
      <div
        className={cn(
          "flex min-h-screen w-full min-w-0 flex-col transition-[padding] duration-200 ease-out",
          collapsed ? "lg:pl-16" : "lg:pl-60"
        )}
      >
        <Topbar />
        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
