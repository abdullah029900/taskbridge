"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TaskFormDialog } from "@/components/tasks/task-form-dialog";
import type { MemberOption, ProjectOption } from "@/components/tasks/types";

/** "Create task" button that opens the create dialog (project preselectable). */
export function NewTaskButton({
  projects,
  members,
  defaultProjectId,
  label = "Create task",
}: {
  projects: ProjectOption[];
  members: MemberOption[];
  defaultProjectId?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        {label}
      </Button>
      <TaskFormDialog
        open={open}
        onClose={() => setOpen(false)}
        projects={projects}
        members={members}
        defaultProjectId={defaultProjectId}
      />
    </>
  );
}
