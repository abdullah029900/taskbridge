import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Server-rendered pagination footer for the tasks table. Preserves all
 * filter params; page 1 links omit the page param for clean URLs.
 */
export function Pagination({
  page,
  totalPages,
  params,
}: {
  page: number;
  totalPages: number;
  /** Current filter params (without `page`). */
  params: Record<string, string>;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams(params);
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    const qs = sp.toString();
    return qs ? `/tasks?${qs}` : "/tasks";
  };

  const pages: Array<number | "gap"> = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    if (start > 2) pages.push("gap");
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push("gap");
    pages.push(totalPages);
  }

  const baseBtn =
    "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-[13px] font-medium transition-colors";

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-5 py-3"
      aria-label="Tasks pagination"
    >
      <p className="text-[13px] tabular-nums text-secondary">
        Page <span className="font-semibold text-slate-700">{page}</span> of{" "}
        {totalPages}
      </p>
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link
            href={href(page - 1)}
            className={cn(baseBtn, "border-border-subtle bg-surface text-secondary hover:bg-canvas")}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className={cn(baseBtn, "pointer-events-none border-border-subtle bg-canvas text-slate-300")}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </span>
        )}
        {pages.map((p, i) =>
          p === "gap" ? (
            <span key={`gap-${i}`} className="px-1 text-[13px] text-slate-400">
              …
            </span>
          ) : (
            <Link
              key={p}
              href={href(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                baseBtn,
                p === page
                  ? "border-primary bg-primary text-white"
                  : "border-border-subtle bg-surface text-secondary hover:bg-canvas"
              )}
            >
              {p}
            </Link>
          )
        )}
        {page < totalPages ? (
          <Link
            href={href(page + 1)}
            className={cn(baseBtn, "border-border-subtle bg-surface text-secondary hover:bg-canvas")}
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className={cn(baseBtn, "pointer-events-none border-border-subtle bg-canvas text-slate-300")}>
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </nav>
  );
}
