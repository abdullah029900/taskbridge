"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserMinus, UserPlus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { updateProject } from "@/app/(app)/projects/actions";
import type { MemberOption } from "@/components/tasks/types";
import type { ProjectMemberUser } from "@/app/(app)/projects/_queries";
import { cn } from "@/lib/utils";
import { ROLE_LABEL } from "@/lib/constants";

/**
 * Manage the members of one project: add workspace members (as members or
 * project managers) and remove existing ones. All changes go through the
 * updateProject server action, which re-validates workspace membership.
 */
export function ProjectMembersDialog({
  open,
  onClose,
  projectId,
  projectName,
  members,
  workspaceMembers,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  members: ProjectMemberUser[];
  workspaceMembers: MemberOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<string[]>([]);
  const [addRole, setAddRole] = useState<"MEMBER" | "MANAGER">("MEMBER");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelected([]);
      setAddRole("MEMBER");
      setBusyId(null);
    }
  }, [open]);

  const memberIds = useMemo(
    () => new Set(members.map((m) => m.user_id)),
    [members]
  );
  const candidates = workspaceMembers.filter((m) => !memberIds.has(m.id));

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => {
    startTransition(async () => {
      const res = await fn();
      setBusyId(null);
      if (res.ok) {
        done?.();
        router.refresh();
      } else {
        toast.error(res.error ?? "Something went wrong");
      }
    });
  };

  const addSelected = () => {
    const ids = selected.filter((id) => !memberIds.has(id));
    if (ids.length === 0) return;
    run(
      () =>
        updateProject(
          addRole === "MANAGER"
            ? { projectId, addManagerIds: ids }
            : { projectId, addMemberIds: ids }
        ),
      () => {
        toast.success(
          addRole === "MANAGER"
            ? "Project manager(s) added"
            : "Member(s) added"
        );
        setSelected([]);
      }
    );
  };

  const removeMember = (userId: string) => {
    setBusyId(userId);
    run(
      () => updateProject({ projectId, removeMemberIds: [userId] }),
      () => toast.success("Member removed")
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Manage members"
      description={`Team of ${projectName}`}
      width="lg"
      footer={
        <Button variant="secondary" onClick={onClose} disabled={pending}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        <section aria-label="Current members">
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            Current members ({members.length})
          </h4>
          {members.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
              No members yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {members.map((m) => (
                <li key={m.user_id} className="flex items-center gap-3 px-3 py-2.5">
                  <Avatar name={m.name} color={m.avatar_color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{m.name}</p>
                    <p className="text-xs text-slate-400">
                      {m.ws_role ? ROLE_LABEL[m.ws_role] : "Workspace member"}
                    </p>
                  </div>
                  <Badge
                    className={
                      m.project_role === "MANAGER"
                        ? "bg-brand-50 text-brand-700 border-brand-200"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }
                  >
                    {m.project_role === "MANAGER" ? "Project Manager" : "Member"}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => removeMember(m.user_id)}
                    disabled={pending && busyId === m.user_id}
                    title={`Remove ${m.name} from this project`}
                    aria-label={`Remove ${m.name} from this project`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <UserMinus className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Add members">
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            Add workspace members
          </h4>
          {candidates.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-400">
              Every workspace member is already on this project.
            </p>
          ) : (
            <>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {candidates.map((m) => {
                  const checked = selected.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 transition-colors",
                        checked
                          ? "border-brand-300 bg-brand-50"
                          : "border-slate-200 hover:bg-slate-50"
                      )}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-brand-600"
                        checked={checked}
                        onChange={() =>
                          setSelected((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((x) => x !== m.id)
                              : [...prev, m.id]
                          )
                        }
                        aria-label={`Select ${m.name}`}
                      />
                      <Avatar name={m.name} color={m.avatar_color} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium text-slate-800">
                          {m.name}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          {ROLE_LABEL[m.role]}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="w-48">
                  <Field label="Add as" htmlFor="add-role">
                    <Select
                      id="add-role"
                      value={addRole}
                      onChange={(e) =>
                        setAddRole(e.target.value as "MEMBER" | "MANAGER")
                      }
                    >
                      <option value="MEMBER">Member</option>
                      <option value="MANAGER">Project Manager</option>
                    </Select>
                  </Field>
                </div>
                <Button
                  onClick={addSelected}
                  disabled={pending || selected.length === 0}
                >
                  <UserPlus className="h-4 w-4" />
                  Add {selected.length > 0 ? `(${selected.length})` : ""}
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </Dialog>
  );
}
