import { Card, CardBody } from "@/components/ui/card";
import { AvatarWithName } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/team/member-card";
import { StarRating } from "@/components/team/peer-feedback-form";
import {
  CONTRIBUTION_METHODOLOGY,
  FEEDBACK_DIMENSIONS,
  FEEDBACK_DIMENSION_LABEL,
} from "@/lib/constants";
import { cn, fmtHours } from "@/lib/utils";
import type { MemberContribution } from "@/server/contrib";
import type { WorkspaceRole } from "@/types";

/**
 * Contribution Intelligence card — renders the four SEPARATE metric groups
 * (Workload / Completion / Timeliness / Peer feedback) produced by
 * buildContributionReport for one member. Deliberately NO composite score:
 * each group shows the methodology formula it is computed with.
 *
 * Reused on the member detail page and the contribution analytics dashboard.
 */

export interface ContributionCardMember {
  name: string;
  role: WorkspaceRole;
  avatarColor: string;
}

function MetricGroup({
  title,
  formula,
  children,
  footer,
}: {
  title: string;
  formula: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border-subtle bg-canvas/60 p-3.5">
      <h4 className="text-[11px] font-semibold uppercase tracking-wide text-secondary">{title}</h4>
      <p className="mt-0.5 text-[11px] leading-snug text-secondary">{formula}</p>
      <dl className="mt-2 space-y-0.5">{children}</dl>
      {footer}
    </section>
  );
}

function MetricRow({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <dt className="text-xs text-secondary">{label}</dt>
      <dd className={cn("text-right text-sm font-medium text-slate-800", valueClass)}>{value}</dd>
    </div>
  );
}

function DimensionBars({ contribution }: { contribution: MemberContribution }) {
  return (
    <div className="mt-2.5 space-y-1.5">
      {FEEDBACK_DIMENSIONS.map((d) => {
        const stat = contribution.feedback.byDimension[d];
        const label =
          stat.count > 0
            ? `${stat.avg} of 5 from ${stat.count} ${stat.count === 1 ? "rating" : "ratings"}`
            : "no ratings";
        return (
          <div key={d} className="flex items-center gap-2">
            <span
              className="w-24 shrink-0 truncate text-[11px] text-secondary"
              title={FEEDBACK_DIMENSION_LABEL[d]}
            >
              {FEEDBACK_DIMENSION_LABEL[d]}
            </span>
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-container"
              role="img"
              aria-label={`${FEEDBACK_DIMENSION_LABEL[d]}: ${label}`}
            >
              <div
                className="h-full rounded-full bg-warning"
                style={{ width: `${stat.count > 0 ? (stat.avg / 5) * 100 : 0}%` }}
              />
            </div>
            <span className="w-7 shrink-0 text-right text-[11px] font-medium tabular-nums text-secondary">
              {stat.count > 0 ? stat.avg.toFixed(1) : "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ContributionCard({
  member,
  contribution,
}: {
  /** Optional header (avatar + role). Omitted on the member detail page where the page header already identifies the person. */
  member?: ContributionCardMember;
  contribution: MemberContribution;
}) {
  const { workload, completion, timeliness, feedback } = contribution;
  const m = CONTRIBUTION_METHODOLOGY;

  return (
    <Card className="h-full">
      {member && (
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-5 py-3.5">
          <AvatarWithName name={member.name} color={member.avatarColor} size="md" />
          <RoleBadge role={member.role} />
        </div>
      )}

      <CardBody>
        <div className="grid gap-3 sm:grid-cols-2">
          <MetricGroup title={m.workload.title} formula={m.workload.formula}>
            <MetricRow label="Assigned tasks" value={workload.assignedTasks} />
            <MetricRow label="Estimated hours" value={fmtHours(workload.estimatedHours)} />
            <MetricRow label="Share of team tasks" value={`${workload.taskSharePct}%`} />
            <MetricRow label="Share of team hours" value={`${workload.hoursSharePct}%`} />
          </MetricGroup>

          <MetricGroup title={m.completion.title} formula={m.completion.formula}>
            <MetricRow label="Completed" value={completion.completed} valueClass="text-emerald-600" />
            <MetricRow label="In progress" value={completion.inProgress} />
            <MetricRow
              label="Completion rate"
              value={
                completion.completionRate === null
                  ? "No assigned tasks"
                  : `${Math.round(completion.completionRate * 100)}%`
              }
            />
          </MetricGroup>

          <MetricGroup title={m.timeliness.title} formula={m.timeliness.formula}>
            <MetricRow
              label="On-time rate"
              value={
                timeliness.onTimeRate === null
                  ? "No completed tasks with due dates"
                  : `${Math.round(timeliness.onTimeRate * 100)}%`
              }
            />
            <MetricRow
              label="Overdue tasks"
              value={timeliness.overdue}
              valueClass={timeliness.overdue > 0 ? "text-error" : undefined}
            />
            <MetricRow label="Avg cycle time" value={fmtHours(timeliness.avgCycleHours)} />
            <MetricRow label="Avg lateness" value={fmtHours(timeliness.avgLatenessHours)} />
          </MetricGroup>

          <MetricGroup
            title={m.feedback.title}
            formula={m.feedback.formula}
            footer={
              <>
                <DimensionBars contribution={contribution} />
                {feedback.count > 0 && feedback.lowSample && (
                  <p className="mt-2 inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning-container px-1.5 py-0.5 text-[10px] font-medium text-on-warning-container">
                    Small sample — interpret with care
                  </p>
                )}
              </>
            }
          >
            <MetricRow
              label="Average rating"
              value={
                feedback.avg === null ? (
                  "No feedback yet"
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <StarRating value={Math.round(feedback.avg)} />
                    <span className="tabular-nums">{feedback.avg.toFixed(1)} / 5</span>
                  </span>
                )
              }
            />
            <MetricRow label="Ratings received" value={feedback.count} />
          </MetricGroup>
        </div>
        <p className="mt-3 text-[11px] leading-snug text-slate-400">{m.disclaimer}</p>
      </CardBody>
    </Card>
  );
}
