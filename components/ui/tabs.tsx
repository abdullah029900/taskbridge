"use client";

import { cn } from "@/lib/utils";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
}

/**
 * Segmented control (design: gray track, active white segment with hairline
 * border) — used for Board/Table and Grid/Table view toggles.
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-canvas p-1",
        className
      )}
      role="tablist"
    >
      {items.map((item) => (
        <button
          key={item.value}
          role="tab"
          aria-selected={value === item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors duration-150",
            value === item.value
              ? "border border-border-subtle bg-surface text-slate-900 shadow-sm"
              : "text-secondary hover:text-slate-900"
          )}
        >
          {item.icon}
          {item.label}
          {typeof item.count === "number" && (
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                value === item.value ? "bg-surface-container text-secondary" : "bg-surface-container text-secondary"
              )}
            >
              {item.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/**
 * Underline tabs (design: active indigo label with 2px indigo underline,
 * count badges) — used for page-level sections (project detail, settings).
 */
export function UnderlineTabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn("flex items-center gap-6 border-b border-border-subtle", className)}
      role="tablist"
    >
      {items.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              "relative -mb-px inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium transition-colors duration-150",
              active ? "text-primary" : "text-secondary hover:text-slate-900"
            )}
          >
            {item.icon}
            {item.label}
            {typeof item.count === "number" && (
              <span className="text-[13px] font-medium tabular-nums text-slate-400">
                ({item.count})
              </span>
            )}
            {active && (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-[-1px] h-0.5 rounded-full bg-primary"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
