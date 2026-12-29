"use client";

import { useState } from "react";
import { FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import type { MemberOption } from "@/components/tasks/types";

/** "Create project" button that opens the create dialog (client-side state only). */
export function ProjectCreateButton({
  workspaceId,
  members,
}: {
  workspaceId: string;
  members: MemberOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <FolderPlus className="h-4 w-4" />
        Create project
      </Button>
      <ProjectFormDialog
        open={open}
        onClose={() => setOpen(false)}
        workspaceId={workspaceId}
        members={members}
      />
    </>
  );
}
