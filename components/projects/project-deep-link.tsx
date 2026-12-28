"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Honors the `?project=` deep-link param on /projects: replaces the URL with
 * the project detail page (history-safe — the back button still works).
 */
export function ProjectDeepLink({ projectId }: { projectId: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/projects/${projectId}`);
  }, [router, projectId]);
  return null;
}
