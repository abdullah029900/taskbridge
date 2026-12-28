"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Avatar } from "@/components/ui/avatar";
import { createProject, updateProject } from "@/app/(app)/projects/actions";
import type { MemberOption } from "@/components/tasks/types";
import { cn } from "@/lib/utils";
import {
  PROJECT_PRIORITIES,
  PROJECT_PRIORITY_LABEL,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  ROLE_LABEL,
} from "@/lib/constants";
import type { Project, ProjectPriority, ProjectStatus } from "@/types";

/**
 * Create / edit project dialog. Create mode also picks the initial team
 * (members + project managers); edit mode edits the core fields — membership
 * is managed from the project page so every change is expressed through
 * add/remove operations.
 */

const formSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Project name is too short")
      .max(120, "Project name is too long"),
    description: z.string().trim().max(2000, "Description is too long"),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
    status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").or(z.literal("")),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").or(z.literal("")),
  })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

/** Statuses selectable when creating: planning before execution. */
const CREATE_STATUSES: ProjectStatus[] = ["PLANNING", "ACTIVE"];

function MemberCheckboxList({
  options,
  selected,
  onToggle,
  emptyLabel,
}: {
  options: MemberOption[];
  selected: string[];
  onToggle: (id: string) => void;
  emptyLabel: string;
}) {
  if (options.length === 0) {
    return <p className="text-xs text-slate-400">{emptyLabel}</p>;
  }
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {options.map((m) => {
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
              onChange={() => onToggle(m.id)}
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
  );
}

export function ProjectFormDialog({
  open,
  onClose,
  workspaceId,
  members,
  project,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  members: MemberOption[];
  /** Present in edit mode. */
  project?: Project;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<ProjectPriority>("MEDIUM");
  const [status, setStatus] = useState<ProjectStatus>("PLANNING");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [managerIds, setManagerIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isEdit = !!project;
  const statusOptions = isEdit
    ? PROJECT_STATUSES.filter((s) => s !== "ARCHIVED")
    : CREATE_STATUSES;

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setName(project?.name ?? "");
    setDescription(project?.description ?? "");
    setPriority(project?.priority ?? "MEDIUM");
    setStatus(project?.status === "ARCHIVED" ? "ACTIVE" : project?.status ?? "PLANNING");
    setStartDate(project?.start_date ?? "");
    setEndDate(project?.end_date ?? "");
    setMemberIds([]);
    setManagerIds([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (list: string[], setList: (v: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const submit = () => {
    const parsed = formSchema.safeParse({
      name,
      description,
      priority,
      status,
      startDate,
      endDate,
    });
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!map[key]) map[key] = issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    startTransition(async () => {
      if (project) {
        const res = await updateProject({
          projectId: project.id,
          ...parsed.data,
        });
        if (res.ok) {
          toast.success("Project updated");
          onClose();
          router.refresh();
        } else {
          toast.error(res.error);
        }
      } else {
        const res = await createProject({
          workspaceId,
          ...parsed.data,
          memberIds,
          managerIds,
        });
        if (res.ok) {
          toast.success("Project created");
          onClose();
          router.push(`/projects/${res.data.projectId}`);
        } else {
          toast.error(res.error);
        }
      }
    });
  };

  const managerCandidates = members.filter(
    (m) => m.role === "OWNER" || m.role === "MANAGER"
  );
  const memberCandidates = members.filter(
    (m) => !(m.role === "OWNER" || m.role === "MANAGER")
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit project" : "New project"}
      description={
        isEdit
          ? "Update the project details. Membership is managed on the project page."
          : "Create a project and invite the initial team."
      }
      width="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Saving…" : isEdit ? "Save changes" : "Create project"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name" htmlFor="project-name" error={errors.name}>
          <Input
            id="project-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Website Redesign"
            maxLength={120}
          />
        </Field>

        <Field label="Description" htmlFor="project-description" error={errors.description}>
          <Textarea
            id="project-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this project about?"
            maxLength={2000}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority" htmlFor="project-priority" error={errors.priority}>
            <Select
              id="project-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ProjectPriority)}
            >
              {PROJECT_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PROJECT_PRIORITY_LABEL[p]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Status"
            htmlFor="project-status"
            error={errors.status}
            hint={isEdit ? undefined : "New projects start in planning or active."}
          >
            <Select
              id="project-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
            >
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="project-start" error={errors.startDate}>
            <Input
              id="project-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Field>
          <Field label="End date" htmlFor="project-end" error={errors.endDate}>
            <Input
              id="project-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>

        {!isEdit && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                Project managers
              </p>
              <p className="mb-2 text-xs text-slate-400">
                Workspace owners and managers can manage this project.
              </p>
              <MemberCheckboxList
                options={managerCandidates}
                selected={managerIds}
                onToggle={(id) => toggle(managerIds, setManagerIds, id)}
                emptyLabel="No workspace managers to add."
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                Members
              </p>
              <MemberCheckboxList
                options={memberCandidates}
                selected={memberIds}
                onToggle={(id) => toggle(memberIds, setMemberIds, id)}
                emptyLabel="No other workspace members yet."
              />
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
