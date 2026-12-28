import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return format(parseISO(value), "MMM d, yyyy");
  } catch {
    return value;
  }
}

export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return format(parseISO(value), "MMM d, yyyy HH:mm");
  } catch {
    return value;
  }
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return "—";
  try {
    return formatDistanceToNow(parseISO(value), { addSuffix: true });
  } catch {
    return value;
  }
}

export function fmtHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return "—";
  const h = Math.round(hours * 10) / 10;
  return `${h}h`;
}

export function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function pct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export type DueState = "overdue" | "today" | "soon" | "later" | "none";

export function dueState(dueDate: string | null | undefined, now = new Date()): DueState {
  if (!dueDate) return "none";
  const due = parseISO(dueDate + (dueDate.length === 10 ? "T23:59:59" : ""));
  const diffMs = due.getTime() - now.getTime();
  if (diffMs < 0) return "overdue";
  const days = diffMs / 86_400_000;
  if (days < 1) return "today";
  if (days <= 3) return "soon";
  return "later";
}

export const DUE_STATE_CLASS: Record<DueState, string> = {
  overdue: "text-red-600 font-medium",
  today: "text-amber-600 font-medium",
  soon: "text-amber-500",
  later: "text-slate-500",
  none: "text-slate-400",
};

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "workspace";
}

export function statusProgress(status: string): number {
  switch (status) {
    case "COMPLETED": return 100;
    case "IN_REVIEW": return 75;
    case "IN_PROGRESS": return 50;
    case "TODO": return 15;
    default: return 0;
  }
}
