export function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-surface-container ${className ?? ""}`} />;
}

export function CardSkeleton() {
  return (
    <div className="rounded-xl border border-border-subtle bg-surface p-5 shadow-sm">
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="mt-3 h-8 w-1/2" />
      <Skeleton className="mt-4 h-3 w-2/3" />
    </div>
  );
}
