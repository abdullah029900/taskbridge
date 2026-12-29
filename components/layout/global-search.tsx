"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

/**
 * Global task search in the topbar. Enter routes to the tasks table with the
 * query pre-filled (`/tasks?q=…`) — the table's server-side search does the rest.
 */
export function GlobalSearch() {
  const router = useRouter();
  const [value, setValue] = useState("");

  return (
    <form
      role="search"
      className="relative hidden w-64 items-center md:flex lg:w-80"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        router.push(q ? `/tasks?q=${encodeURIComponent(q)}` : "/tasks");
      }}
    >
      <Search
        className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
        aria-hidden
      />
      <input
        type="search"
        aria-label="Search tasks"
        placeholder="Search tasks..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded-md border border-border-subtle bg-canvas py-1.5 pl-9 pr-3 text-[13px] text-slate-900 transition-colors duration-150 placeholder:text-slate-400 focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
    </form>
  );
}
