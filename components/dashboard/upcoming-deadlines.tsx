import Link from "next/link";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { cn, DUE_STATE_CLASS, dueState, fmtDate } from "@/lib/utils";
import type { UpcomingDeadline } from "@/lib/dashboard";

/**
 * Incomplete tasks due in the next 7 days (overdue items first), each
 * linking to the task detail on the tasks page.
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
            className="text-xs font-medium text-brand-600 hover:text-brand-700"
          >
            View tasks
          </Link>
        }
      />
      <CardBody className="max-h-96 overflow-y-auto">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            Nothing due in the next 7 days. Tasks with deadlines will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((task) => {
              const state = dueState(task.dueDate);
              return (
                <li key={task.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/tasks?task=${task.id}`}
                      className="block truncate text-sm font-medium text-slate-800 hover:text-brand-600"
                    >
                      {task.title}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {task.projectName}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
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
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-slate-300"
                      />
                    )}
                    <span
                      className={cn(
                        "whitespace-nowrap text-xs",
                        DUE_STATE_CLASS[state]
                      )}
                    >
                      {fmtDate(task.dueDate)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
