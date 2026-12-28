import { CardSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function TasksLoading() {
  return (
    <div>
      <Skeleton className="h-8 w-36" />
      <div className="mt-6 flex items-center gap-3">
        <Skeleton className="h-11 w-56" />
        <Skeleton className="h-9.5 w-32" />
      </div>
      <Skeleton className="mt-4 h-14 w-full" />
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
