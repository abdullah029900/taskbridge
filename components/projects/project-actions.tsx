"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ProjectFormDialog } from "@/components/projects/project-form-dialog";
import { archiveProject } from "@/app/(app)/projects/actions";
import type { Project } from "@/types";

/**
 * Header actions for the project detail page: edit (opens the form dialog)
 * and archive (confirm dialog), shown according to server-side permissions.
 * Presentation only — the archive confirm dialog wiring is unchanged.
 */
export function ProjectActions({
  project,
  canEdit,
  canArchive,
}: {
  project: Project;
  canEdit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  return (
    <>
      {canEdit && (
        <Button variant="secondary" onClick={() => setEditOpen(true)}>
          <PenLine className="h-4 w-4" />
          Edit project
        </Button>
      )}
      {canArchive && project.status !== "ARCHIVED" && (
        <Button
          variant="secondary"
          className="text-error hover:bg-error-container hover:text-error"
          onClick={() => setArchiveOpen(true)}
        >
          <Archive className="h-4 w-4" />
          Archive
        </Button>
      )}

      <ProjectFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        workspaceId={project.workspace_id}
        members={[]}
        project={project}
      />

      <ConfirmDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Archive project"
        description={`"${project.name}" will be moved to archived projects. Tasks stay intact and the project can be reactivated later by editing its status.`}
        confirmLabel="Archive project"
        destructive
        action={() => archiveProject(project.id)}
        onDone={() => router.refresh()}
      />
    </>
  );
}
