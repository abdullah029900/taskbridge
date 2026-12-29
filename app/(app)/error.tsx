"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app error boundary]", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-border-subtle bg-surface px-6 py-16 text-center shadow-[var(--shadow-card)]">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error-container">
        <TriangleAlert className="h-5.5 w-5.5 text-error" aria-hidden />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">Something went wrong</h2>
      <p className="mt-1.5 max-w-sm text-sm text-secondary">
        The page failed to load. You can retry — if the problem persists, sign out and sign back
        in.
      </p>
      <Button className="mt-5" onClick={reset}>
        <RotateCcw className="h-4 w-4" />
        Try again
      </Button>
    </div>
  );
}
