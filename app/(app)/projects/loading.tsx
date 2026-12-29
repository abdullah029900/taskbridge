import { Skeleton } from "@/components/ui/skeleton";

/** Loading skeleton mirroring the redesigned projects list layout. */
export default function ProjectsLoading() {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Skeleton className="h-9 w-40" />
          <Skeleton className="mt-2 h-4 w-80" />
        </div>
        <Skeleton className="h-10 w-36 rounded-lg" />
      </div>

      <Skeleton className="mb-5 h-[58px] w-full rounded-xl" />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border-subtle bg-surface p-5 shadow-[var(--shadow-card)]"
          >
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-5 w-24 rounded-md" />
            </div>
            <Skeleton className="mt-3 h-5 w-2/3" />
            <Skeleton className="mt-2 h-3.5 w-full" />
            <Skeleton className="mt-1.5 h-3.5 w-4/5" />
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-10" />
              </div>
              <Skeleton className="mt-2 h-2 w-full rounded-full" />
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3.5">
              <div className="flex items-center">
                <Skeleton className="h-5 w-5 rounded-full" />
                <Skeleton className="-ml-2 h-5 w-5 rounded-full ring-2 ring-white" />
                <Skeleton className="-ml-2 h-5 w-5 rounded-full ring-2 ring-white" />
              </div>
              <Skeleton className="h-3.5 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
