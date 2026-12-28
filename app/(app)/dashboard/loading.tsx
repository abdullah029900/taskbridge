import { Card, CardBody } from "@/components/ui/card";
import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";

/** Skeleton mirroring the dashboard layout while server data loads. */
export default function DashboardLoading() {
  return (
    <div>
      {/* Welcome header */}
      <div className="mb-6">
        <Skeleton className="h-8 w-64 max-w-full" />
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-5 w-24 rounded-md" />
          <Skeleton className="h-5 w-28 rounded-md" />
        </div>
      </div>

      <div className="space-y-6">
        {/* Stat cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>

        {/* Charts */}
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <Card key={i}>
              <CardBody>
                <Skeleton className="h-4 w-36" />
                <Skeleton className="mt-5 h-[272px] w-full" />
              </CardBody>
            </Card>
          ))}
        </div>

        {/* Project progress + upcoming deadlines */}
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <Card key={i}>
              <CardBody className="space-y-5">
                <Skeleton className="h-4 w-36" />
                {Array.from({ length: 4 }).map((_, j) => (
                  <div key={j}>
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="mt-2.5 h-1.5 w-full rounded-full" />
                    <Skeleton className="mt-2 h-3 w-2/5" />
                  </div>
                ))}
              </CardBody>
            </Card>
          ))}
        </div>

        {/* Activity feed + team productivity */}
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <Card key={i}>
              <CardBody className="space-y-4">
                <Skeleton className="h-4 w-32" />
                {Array.from({ length: 5 }).map((_, j) => (
                  <div key={j} className="flex items-center gap-3">
                    <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
