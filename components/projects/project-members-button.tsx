"use client";

import { useState } from "react";
import { UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProjectMembersDialog } from "@/components/projects/project-members-dialog";
import type { MemberOption } from "@/components/tasks/types";
import type { ProjectMemberUser } from "@/app/(app)/projects/_queries";

/** "Manage members" button + dialog, rendered in the project detail header card. */
export function ProjectMembersButton({
  projectId,
  projectName,
  members,
  workspaceMembers,
}: {
  projectId: string;
  projectName: string;
  members: ProjectMemberUser[];
  workspaceMembers: MemberOption[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <UserCog className="h-4 w-4" />
        Manage members
      </Button>
      <ProjectMembersDialog
        open={open}
        onClose={() => setOpen(false)}
        projectId={projectId}
        projectName={projectName}
        members={members}
        workspaceMembers={workspaceMembers}
      />
    </>
  );
}
