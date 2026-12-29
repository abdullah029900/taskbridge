"use client";

import { useRouter } from "next/navigation";
import { KanbanSquare, Table2 } from "lucide-react";
import { Tabs } from "@/components/ui/tabs";

/** Board / table view toggle — keeps all other query params intact. */
export function ViewToggle({
  view,
  params,
}: {
  view: "board" | "table";
  /** Current filter params (already URL-encoded-safe key/value pairs). */
  params: Record<string, string>;
}) {
  const router = useRouter();
  return (
    <Tabs
      items={[
        { value: "board", label: "Board", icon: <KanbanSquare className="h-4 w-4" /> },
        { value: "table", label: "Table", icon: <Table2 className="h-4 w-4" /> },
      ]}
      value={view}
      onChange={(v) => {
        const sp = new URLSearchParams(params);
        sp.set("view", v);
        sp.delete("page");
        router.replace(`/tasks?${sp.toString()}`, { scroll: false });
      }}
    />
  );
}
