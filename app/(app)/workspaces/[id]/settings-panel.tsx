"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Copy, Check, Trash2 } from "lucide-react";
import {
  deleteWorkspaceAction,
  updateWorkspaceAction,
} from "@/app/(app)/workspaces/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { workspaceCreateSchema } from "@/server/validators";
import { zodFieldErrors } from "@/components/layout/form-utils";

/** Prominent, copyable invite-code card. */
export function InviteCodeCard({ inviteCode }: { inviteCode: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      toast.success("Invite code copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the code. Select it manually instead.");
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-mono text-lg font-semibold tracking-[0.2em] text-slate-900">
          {inviteCode}
        </p>
        <p className="mt-0.5 text-xs text-slate-400">
          Teammates can join this workspace with this code from the Workspaces page.
        </p>
      </div>
      <Button variant="secondary" onClick={copy}>
        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        {copied ? "Copied" : "Copy code"}
      </Button>
    </div>
  );
}

/** Workspace settings form (name + description). Rendered for OWNERs only. */
export function WorkspaceSettingsForm({
  workspaceId,
  initialName,
  initialDescription,
}: {
  workspaceId: string;
  initialName: string;
  initialDescription: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = workspaceCreateSchema.safeParse({ name, description });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await updateWorkspaceAction(workspaceId, parsed.data);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Workspace updated.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Workspace name" htmlFor="ws-edit-name" error={errors.name}>
        <Input
          id="ws-edit-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
      </Field>
      <Field label="Description" htmlFor="ws-edit-description" error={errors.description}>
        <Textarea
          id="ws-edit-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={400}
        />
      </Field>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

/** Danger zone: delete the workspace (OWNER only, cascades via FK). */
export function DeleteWorkspaceCard({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-md text-sm text-slate-500">
        Deleting <span className="font-medium text-slate-700">{workspaceName}</span> permanently
        removes its members, projects, tasks, comments, attachments and activity history. This
        cannot be undone.
      </p>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <Trash2 className="h-4 w-4" aria-hidden />
        Delete workspace
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete workspace"
        description={`Are you sure you want to delete "${workspaceName}"? All projects, tasks and history in this workspace will be permanently removed.`}
        confirmLabel="Delete workspace"
        destructive
        action={() => deleteWorkspaceAction(workspaceId)}
        onDone={() => router.push("/workspaces")}
      />
    </div>
  );
}
