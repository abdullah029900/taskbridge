import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/shared/stat-card";
import type { ProjectProgressItem } from "@/lib/dashboard";

/**
 * Recently updated projects with completion ratio bars. Each row deep-links
 * to the project filter on the projects page. Bar tone encodes project
 * status: completed = green, on hold = amber, everything else = brand indigo.
 */
export function ProjectProgress({ projects }: { projects: ProjectProgressItem[] }) {
  return (
    <Card className="h-full">
      <CardHeader
        title="Project progress"
        subtitle="Recently updated projects"
        actions={
          <Link
            href="/projects"
            className="text-[13px] font-medium text-primary hover:text-brand-700"
          >
            View all
          </Link>
        }
      />
      <CardBody className="max-h-96 overflow-y-auto">
        {projects.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No projects yet. Create your first project to track its progress here.
          </p>
        ) : (
          <ul className="space-y-5">
            {projects.map((project) => (
              <li key={project.id}>
                <Link href={`/projects?project=${project.id}`} className="group block">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-medium text-slate-900 group-hover:text-primary">
                      {project.name}
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums text-secondary">
                      {project.progressPct}%
                    </span>
                  </div>
                  <ProgressBar
                    value={project.progressPct}
                    tone={
                      project.status === "COMPLETED"
                        ? "success"
                        : project.status === "ON_HOLD"
                          ? "warning"
                          : "brand"
                    }
                    className="mt-2"
                  />
                  <p className="mt-1.5 text-[12px] tabular-nums text-slate-400">
                    {project.completed} of {project.total} tasks completed
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
