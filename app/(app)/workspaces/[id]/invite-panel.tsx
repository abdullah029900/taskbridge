"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send, XCircle } from "lucide-react";
import { inviteMemberAction, revokeInvitationAction } from "@/app/(app)/workspaces/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { DevLinkBox } from "@/components/layout/dev-link-box";
import { RoleToneBadge } from "@/app/(app)/workspaces/workspace-dialogs";
import { InviteCodeCard } from "@/app/(app)/workspaces/[id]/settings-panel";
import { relativeTime } from "@/lib/utils";
import { inviteSchema } from "@/server/validators";
import { zodFieldErrors } from "@/components/layout/form-utils";

export interface PendingInvitationRow {
  id: string;
  email: string;
  role: "MANAGER" | "MEMBER" | "VIEWER";
  invited_by_name: string;
  expires_at: string;
}

/** Invite flow: segmented tabs for the email form and the join-code display. */
export function InvitePanel({
  workspaceId,
  inviteCode,
  invitations,
}: {
  workspaceId: string;
  inviteCode: string;
  invitations: PendingInvitationRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"MANAGER" | "MEMBER" | "VIEWER">("MEMBER");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = inviteSchema.safeParse({ email, role });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }
    setErrors({});
    startTransition(async () => {
      const res = await inviteMemberAction(workspaceId, parsed.data);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`Invitation created for ${parsed.data.email}.`);
      setInviteUrl(res.data.inviteUrl);
      setEmail("");
      router.refresh();
    });
  }

  function revoke(id: string) {
    startTransition(async () => {
      const res = await revokeInvitationAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Invitation revoked.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "email", label: "Email invite" },
          { value: "code", label: "Join code" },
        ]}
      />

      {tab === "email" ? (
        <div className="space-y-5">
          <form onSubmit={submit} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_150px]">
              <Field label="Email address" htmlFor="invite-email" error={errors.email}>
                <Input
                  id="invite-email"
                  type="email"
                  autoComplete="off"
                  placeholder="teammate@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field label="Role" htmlFor="invite-role" error={errors.role}>
                <Select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as typeof role)}
                >
                  <option value="MANAGER">Manager</option>
                  <option value="MEMBER">Member</option>
                  <option value="VIEWER">Viewer</option>
                </Select>
              </Field>
            </div>
            <Button type="submit" disabled={pending}>
              <Send className="h-4 w-4" aria-hidden />
              {pending ? "Sending…" : "Send invite"}
            </Button>
          </form>

          {inviteUrl && <DevLinkBox url={inviteUrl} label="The invitation link" />}

          <div>
            <h4 className="text-[13px] font-medium text-secondary">Pending invitations</h4>
            {invitations.length === 0 ? (
              <p className="mt-2 text-sm text-slate-400">No pending invitations.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface">
                {invitations.map((invitation) => (
                  <li
                    key={invitation.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {invitation.email}
                      </p>
                      <p className="text-[13px] text-slate-400">
                        Invited by {invitation.invited_by_name} · expires{" "}
                        {relativeTime(invitation.expires_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <RoleToneBadge role={invitation.role} />
                      <Badge tone="info" dot>
                        Pending
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-error hover:bg-error-container hover:text-error"
                        disabled={pending}
                        onClick={() => revoke(invitation.id)}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden />
                        Revoke
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <InviteCodeCard inviteCode={inviteCode} />
      )}
    </div>
  );
}
