import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: "default" | "brand" | "warning" | "danger" | "success";
  href?: string;
}) {
  const tones = {
    default: "bg-secondary-container text-secondary",
    brand: "bg-primary-container text-primary",
    warning: "bg-warning-container text-warning",
    danger: "bg-error-container text-error",
    success: "bg-success-container text-success",
  };
  const body = (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)] transition-shadow duration-150 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-secondary">{label}</p>
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", tones[tone])}>
          <Icon className="h-4.5 w-4.5" aria-hidden />
        </span>
      </div>
      <p
        className={cn(
          "text-[28px] font-semibold leading-9 tracking-[-0.02em] tabular-nums text-slate-900",
          tone === "danger" && "text-error"
        )}
      >
        {value}
      </p>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  );
  return href ? (
    <a href={href} className="block">
      {body}
    </a>
  ) : (
    body
  );
}

export function ProgressBar({
  value,
  className,
  tone = "brand",
}: {
  value: number;
  className?: string;
  tone?: "brand" | "success" | "warning";
}) {
  const tones = {
    brand: "bg-primary",
    success: "bg-success",
    warning: "bg-warning",
  };
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-container", className)}>
      <div
        className={cn("h-full rounded-full transition-all", tones[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}
