"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserMinus } from "lucide-react";
import { changeMemberRoleAction, removeMemberAction } from "@/app/(app)/workspaces/actions";
import { AvatarWithName } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RoleBadge } from "@/components/layout/role-badge";
import { fmtDate } from "@/lib/utils";
import type { WorkspaceRole } from "@/types";

export interface MemberRow {
  id: string;
  user_id: string;
  name: string;
  email: string;
  avatar_color: string;
  role: WorkspaceRole;
  created_at: string;
}

const ROLE_OPTIONS: WorkspaceRole[] = ["MANAGER", "MEMBER", "VIEWER"];

/**
 * Workspace members table. Role editing is OWNER-only (the workspace owner's
 * membership is fixed); removal is available to OWNER/MANAGER under the
 * permission rules enforced server-side.
 */
export function MembersTable({
  members,
  ownerId,
  currentRole,
  currentUserId,
}: {
  members: MemberRow[];
  ownerId: string;
  currentRole: WorkspaceRole;
  currentUserId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [removing, setRemoving] = useState<MemberRow | null>(null);

  const canEditRoles = currentRole === "OWNER";
  const canRemoveAny = currentRole === "OWNER" || currentRole === "MANAGER";

  function changeRole(member: MemberRow, role: WorkspaceRole) {
    if (role === member.role) return;
    startTransition(async () => {
      const res = await changeMemberRoleAction({ memberId: member.id, role });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`${member.name} is now ${role.toLowerCase()}.`);
      router.refresh();
    });
  }

  function mayRemove(member: MemberRow): boolean {
    if (!canRemoveAny) return false;
    if (member.user_id === ownerId) return false;
    if (currentRole === "MANAGER" && member.role === "MANAGER") return false;
    return true;
  }

  return (
    <>
      <Table>
        <THead>
          <TR>
            <TH>Member</TH>
            <TH>Role</TH>
            <TH>Joined</TH>
            <TH className="text-right">Actions</TH>
          </TR>
        </THead>
        <TBody>
          {members.map((member) => {
            const isOwner = member.user_id === ownerId;
            const isSelf = member.user_id === currentUserId;
            return (
              <TR key={member.id}>
                <TD>
                  <AvatarWithName
                    name={member.name + (isSelf ? " (you)" : "")}
                    color={member.avatar_color}
                    sub={member.email}
                  />
                </TD>
                <TD>
                  {canEditRoles && !isOwner ? (
                    <Select
                      aria-label={`Role for ${member.name}`}
                      className="h-8 w-[150px] text-xs"
                      value={member.role}
                      disabled={pending}
                      onChange={(e) => changeRole(member, e.target.value as WorkspaceRole)}
                    >
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <RoleBadge role={member.role} />
                  )}
                </TD>
                <TD className="text-slate-500">{fmtDate(member.created_at)}</TD>
                <TD className="text-right">
                  {mayRemove(member) ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => setRemoving(member)}
                    >
                      <UserMinus className="h-3.5 w-3.5" aria-hidden />
                      Remove
                    </Button>
                  ) : (
                    <span className="text-xs text-slate-300">—</span>
                  )}
                </TD>
              </TR>
            );
          })}
        </TBody>
      </Table>

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove member"
        description={`Remove ${removing?.name ?? "this member"} from the workspace? They will also be taken off this workspace's projects. This does not delete their account.`}
        confirmLabel="Remove member"
        destructive
        action={() => removeMemberAction(removing!.id)}
        onDone={() => router.refresh()}
      />
    </>
  );
}
