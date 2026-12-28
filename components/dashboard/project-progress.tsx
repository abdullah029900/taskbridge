import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/shared/stat-card";
import { PROJECT_STATUS_CLASS, PROJECT_STATUS_LABEL } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import type { ProjectProgressItem } from "@/lib/dashboard";

/**
 * Recently updated projects with completion ratio bars. Each row deep-links
 * to the project filter on the projects page.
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
            className="text-xs font-medium text-brand-600 hover:text-brand-700"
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
                    <span className="min-w-0 truncate text-sm font-medium text-slate-800 group-hover:text-brand-600">
                      {project.name}
                    </span>
                    <Badge className={PROJECT_STATUS_CLASS[project.status]}>
                      {PROJECT_STATUS_LABEL[project.status]}
                    </Badge>
                  </div>
                  <ProgressBar
                    value={project.progressPct}
                    tone={project.progressPct === 100 ? "success" : "brand"}
                    className="mt-2.5"
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-slate-400">
                    <span>
                      {project.completed}/{project.total} tasks
                      {project.progressPct > 0 && (
                        <span className="ml-1.5 text-slate-300" aria-hidden>
                          ·
                        </span>
                      )}
                      {project.progressPct > 0 && (
                        <span className="ml-1.5">{project.progressPct}%</span>
                      )}
                    </span>
                    <span className="whitespace-nowrap">
                      {project.endDate ? `Due ${fmtDate(project.endDate)}` : "No due date"}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
