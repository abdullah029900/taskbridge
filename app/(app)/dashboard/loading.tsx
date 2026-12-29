import { Card, CardBody } from "@/components/ui/card";
import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Skeleton mirroring the dashboard layout while server data loads. */
export default function DashboardLoading() {
  return (
    <div>
      {/* Welcome header */}
      <div className="mb-6">
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="mt-2.5 h-4 w-56 max-w-full" />
      </div>

      <div className="space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <Card key={i}>
              <CardBody>
                <Skeleton className="h-4 w-44" />
                <Skeleton className="mt-5 h-[220px] w-full" />
              </CardBody>
            </Card>
          ))}
        </div>

        {/* Project progress / upcoming deadlines / recent activity */}
        <div className="grid gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Card key={i}>
              <CardBody className="space-y-5">
                <Skeleton className="h-4 w-36" />
                {Array.from({ length: 4 }).map((_, j) => (
                  <div key={j} className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3.5 w-10" />
                    </div>
                    <Skeleton className="h-2 w-full rounded-full" />
                    <Skeleton className="h-3 w-2/5" />
                  </div>
                ))}
              </CardBody>
            </Card>
          ))}
        </div>

        {/* Team this week */}
        <Card>
          <CardBody>
            <Skeleton className="h-4 w-32" />
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
