"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, LoaderCircle, LogIn, Plus } from "lucide-react";
import {
  acceptInvitationAction,
  createWorkspaceAction,
  joinByCodeAction,
} from "@/app/(app)/workspaces/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { workspaceCreateSchema } from "@/server/validators";
import { ROLE_LABEL } from "@/lib/constants";
import { zodFieldErrors } from "@/components/layout/form-utils";
import type { WorkspaceRole } from "@/types";

/** Spec role tones: owner=brand, manager=warning, member/viewer=neutral. */
const ROLE_TONE: Record<WorkspaceRole, "brand" | "warning" | "neutral"> = {
  OWNER: "brand",
  MANAGER: "warning",
  MEMBER: "neutral",
  VIEWER: "neutral",
};

/** Role chip using design-system container tones. */
export function RoleToneBadge({ role, className }: { role: WorkspaceRole; className?: string }) {
  return (
    <Badge tone={ROLE_TONE[role]} className={className}>
      {ROLE_LABEL[role]}
    </Badge>
  );
}

/** "New workspace" dialog: any member can create one and becomes its OWNER. */
export function NewWorkspaceDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit() {
    const parsed = workspaceCreateSchema.safeParse({ name, description });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await createWorkspaceAction(parsed.data);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Workspace "${parsed.data.name}" created. You are its owner.`);
      setName("");
      setDescription("");
      onClose();
      router.push(`/workspaces/${res.data.id}`);
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New workspace"
      description="Create a workspace for your team. You will be its owner."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Creating…" : "Create workspace"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Workspace name" htmlFor="ws-name" error={errors.name}>
          <Input
            id="ws-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Product Team"
            maxLength={80}
          />
        </Field>
        <Field
          label="Description"
          htmlFor="ws-description"
          error={errors.description}
          hint="Optional — what is this workspace for?"
        >
          <Textarea
            id="ws-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Everything the product team is working on this quarter."
            maxLength={400}
          />
        </Field>
      </div>
    </Dialog>
  );
}

/** "Join workspace" dialog: enter an invite code shared by a teammate. */
export function JoinWorkspaceDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | undefined>();

  function submit() {
    const trimmed = code.trim();
    if (!trimmed) {
      setError("Enter the invite code you were given.");
      return;
    }
    setError(undefined);
    startTransition(async () => {
      const res = await joinByCodeAction(trimmed);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Joined the workspace.");
      setCode("");
      onClose();
      router.push(`/workspaces/${res.data.id}`);
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Join a workspace"
      description="Enter the invite code shared by a workspace member."
      width="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Joining…" : "Join workspace"}
          </Button>
        </>
      }
    >
      <Field label="Invite code" htmlFor="join-code" error={error}>
        <Input
          id="join-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. K7R2MQTP"
          className="font-mono tracking-widest uppercase"
          autoComplete="off"
        />
      </Field>
    </Dialog>
  );
}

export interface PendingInvite {
  token: string;
  workspaceName: string;
  workspaceId: string;
  role: Exclude<WorkspaceRole, "OWNER">;
}

/** Banner card shown at /workspaces?invite=… — accept or dismiss the invite. */
export function AcceptInvitationCard({ invite }: { invite: PendingInvite }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dismissed, setDismissed] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  if (dismissed) return null;

  function accept() {
    startTransition(async () => {
      const res = await acceptInvitationAction(invite.token);
      if (res.ok) {
        toast.success(`You joined ${invite.workspaceName}.`);
        router.push(`/workspaces/${res.data.workspaceId}`);
      } else {
        setFailed(res.error);
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="rounded-xl border border-brand-200 bg-primary-container p-5">
      <h2 className="text-[15px] font-semibold text-on-primary-container">
        Invitation to join {invite.workspaceName}
      </h2>
      <p className="mt-1 text-[13px] leading-[18px] text-on-primary-container/80">
        You have been invited as {ROLE_LABEL[invite.role]}. Accept to start collaborating in this
        workspace.
      </p>
      {failed && (
        <p className="mt-2 text-sm font-medium text-error" role="alert">
          {failed}
        </p>
      )}
      <div className="mt-4 flex items-center gap-2">
        <Button onClick={accept} disabled={pending}>
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : null}
          {pending ? "Accepting…" : "Accept invitation"}
          {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
        </Button>
        <Button variant="ghost" onClick={() => setDismissed(true)} disabled={pending}>
          Not now
        </Button>
      </div>
    </div>
  );
}

/** Header actions for the workspaces list: create + join dialogs. */
export function WorkspaceListActions() {
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setJoinOpen(true)}>
        <LogIn className="h-4 w-4" aria-hidden />
        Join workspace
      </Button>
      <Button onClick={() => setCreateOpen(true)}>
        <Plus className="h-4 w-4" aria-hidden />
        Create workspace
      </Button>
      <NewWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <JoinWorkspaceDialog open={joinOpen} onClose={() => setJoinOpen(false)} />
    </>
  );
}
