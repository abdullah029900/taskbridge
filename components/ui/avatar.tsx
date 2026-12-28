import { cn, initials } from "@/lib/utils";

export function Avatar({
  name,
  color = "#4f46e5",
  size = "md",
  className,
}: {
  name: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    xs: "h-5 w-5 text-[9px]",
    sm: "h-6.5 w-6.5 text-[10px]",
    md: "h-8 w-8 text-xs",
    lg: "h-12 w-12 text-sm",
  };
  return (
    <span
      aria-hidden
      title={name}
      style={{ backgroundColor: color }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        sizes[size],
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Avatar with the person's name beside it (lists, tables, comments). */
export function AvatarWithName({
  name,
  color,
  size = "sm",
  sub,
}: {
  name: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
  sub?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <Avatar name={name} color={color} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-slate-800">{name}</span>
        {sub && <span className="block truncate text-xs text-slate-400">{sub}</span>}
      </span>
    </span>
  );
}
