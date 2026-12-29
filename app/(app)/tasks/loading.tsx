import { Skeleton } from "@/components/ui/skeleton";

/** Loading skeleton mirroring the redesigned tasks board layout. */
export default function TasksLoading() {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Skeleton className="h-9 w-36" />
          <Skeleton className="mt-2 h-4 w-96" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-40 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>

      <Skeleton className="mb-5 h-[58px] w-full rounded-xl" />

      <div className="flex items-stretch gap-4">
        {Array.from({ length: 5 }).map((_, col) => (
          <div
            key={col}
            className="flex min-w-[240px] flex-1 flex-col rounded-xl border border-border-subtle/70 bg-canvas p-3"
          >
            <div className="flex items-center gap-2 px-1 pb-2 pt-1">
              <Skeleton className="h-2 w-2 rounded-full" />
              <Skeleton className="h-4 w-20" />
              <Skeleton className="ml-auto h-5 w-8 rounded-md border border-border-subtle bg-surface" />
            </div>
            <div className="flex flex-col gap-3">
              {(col === 0 ? [0, 1] : [0]).map((card) => (
                <div
                  key={card}
                  className="rounded-lg border border-border-subtle bg-surface p-3.5 shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-3 w-3" />
                  </div>
                  <Skeleton className="mt-2 h-4 w-11/12" />
                  <Skeleton className="mt-1.5 h-3.5 w-3/4" />
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <Skeleton className="h-5 w-24 rounded-md" />
                    <Skeleton className="h-5 w-14 rounded-md" />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <Skeleton className="h-3 w-10" />
                    <Skeleton className="h-5 w-5 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
