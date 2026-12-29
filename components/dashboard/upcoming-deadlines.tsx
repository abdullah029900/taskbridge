import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { cn, fmtDate } from "@/lib/utils";
import type { UpcomingDeadline } from "@/lib/dashboard";

/**
 * Incomplete tasks due in the next 7 days (overdue items first), each
 * linking to the task detail on the tasks page. Overdue due dates render in
 * the error color.
 */
export function UpcomingDeadlines({ items }: { items: UpcomingDeadline[] }) {
  return (
    <Card className="h-full">
      <CardHeader
        title="Upcoming deadlines"
        subtitle="Next 7 days, plus anything overdue"
        actions={
          <Link
            href="/tasks"
            className="text-[13px] font-medium text-primary hover:text-brand-700"
          >
            Tasks
          </Link>
        }
      />
      <CardBody className="max-h-96 overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Nothing due in the next 7 days. Tasks with deadlines will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {items.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/tasks?task=${task.id}`}
                    className="block truncate text-sm font-medium text-slate-900 hover:text-primary"
                  >
                    {task.title}
                  </Link>
                  <p className="mt-0.5 truncate text-[13px] text-secondary">
                    Due{" "}
                    <span className={cn(task.overdue && "font-medium text-error")}>
                      {fmtDate(task.dueDate)}
                    </span>
                    <span className="mx-1 text-slate-300" aria-hidden>
                      ·
                    </span>
                    <span className="text-secondary">{task.projectName}</span>
                  </p>
                </div>
                {task.assigneeName ? (
                  <Avatar
                    name={task.assigneeName}
                    color={task.assigneeColor ?? undefined}
                    size="xs"
                  />
                ) : (
                  <span
                    role="img"
                    title="Unassigned"
                    aria-label="Unassigned"
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-surface-container-high"
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
