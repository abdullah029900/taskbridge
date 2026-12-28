"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Honors the `?task=` deep-link param: replaces the URL with the task detail
 * page (history-safe — the back button still works).
 */
export function TaskDeepLink({ taskId }: { taskId: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/tasks/${taskId}`);
  }, [router, taskId]);
  return null;
}
