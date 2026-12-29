import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bridge,
  FolderKanban,
  KanbanSquare,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { getSessionUser } from "@/server/session";
import { APP_NAME } from "@/lib/constants";
import { buttonStyles } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const FEATURES: {
  icon: LucideIcon;
  tone: string;
  title: string;
  description: string;
}[] = [
  {
    icon: KanbanSquare,
    tone: "bg-primary-container text-primary",
    title: "Kanban task board",
    description:
      "Organize work across backlog, in progress, review and done. Drag cards between columns, set priorities and track estimated versus actual hours.",
  },
  {
    icon: FolderKanban,
    tone: "bg-secondary-container text-on-secondary-container",
    title: "Project workspaces",
    description:
      "Group tasks into projects with owners, priorities, start and end dates, and per-project membership so the right people stay in the loop.",
  },
  {
    icon: BarChart3,
    tone: "bg-info-container text-info",
    title: "Contribution analytics",
    description:
      "Workload, completion, timeliness and peer feedback are reported side by side — with the methodology in the open, never blended into a single score.",
  },
  {
    icon: Bell,
    tone: "bg-warning-container text-warning",
    title: "Deadline accountability",
    description:
      "Automatic reminders as due dates approach, overdue alerts, and a dashboard of upcoming deadlines so commitments never slip silently.",
  },
  {
    icon: Users,
    tone: "bg-success-container text-success",
    title: "Team management",
    description:
      "Invite teammates by email or invite code, assign workspace roles, and keep a clear activity trail of who changed what, and when.",
  },
  {
    icon: ShieldCheck,
    tone: "bg-primary-container text-primary",
    title: "Role-based access",
    description:
      "Owners, managers, members and viewers each get exactly the permissions they need — enforced on the server for every action.",
  },
];

/** Abstract interface composition — decorative, not a product screenshot. */
const PREVIEW_COLUMNS = [
  { dot: "bg-status-backlog", bars: ["w-4/5", "w-3/5"] },
  { dot: "bg-status-todo", bars: ["w-3/4", "w-1/2", "w-2/3"] },
  { dot: "bg-status-progress", bars: ["w-2/3", "w-4/5"] },
  { dot: "bg-status-completed", bars: ["w-1/2", "w-3/4"] },
] as const;

function HeroPreview() {
  return (
    <div aria-hidden className="tb-surface-enter">
      <div className="rounded-xl border border-border-subtle bg-surface p-2 shadow-[var(--shadow-pop)]">
        <div className="rounded-lg border border-border-subtle bg-canvas p-4 sm:p-5">
          {/* Abstract toolbar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-surface" />
              </span>
              <span className="h-2 w-14 rounded-full bg-surface-container-high" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-5 w-12 rounded-md border border-border-subtle bg-surface" />
              <span className="h-5 w-12 rounded-md bg-primary" />
            </div>
          </div>

          {/* Abstract stat tiles */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-lg border border-border-subtle bg-surface p-3">
                <span className="block h-2 w-8 rounded-full bg-surface-container-high" />
                <span
                  className={`mt-2.5 block h-3.5 w-12 rounded-full ${i === 1 ? "bg-brand-200" : "bg-surface-container-high"}`}
                />
              </div>
            ))}
          </div>

          {/* Abstract board columns */}
          <div className="mt-4 grid grid-cols-4 gap-2.5">
            {PREVIEW_COLUMNS.map((col) => (
              <div key={col.dot} className="rounded-lg border border-border-subtle bg-surface p-2">
                <span className={`mb-2 block h-1.5 w-1/3 rounded-full ${col.dot}`} />
                <div className="space-y-1.5">
                  {col.bars.map((width, i) => (
                    <div
                      key={i}
                      className="rounded-md border border-border-subtle bg-canvas p-1.5"
                    >
                      <span className={`block h-1.5 rounded-full bg-surface-container-high ${width}`} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function LandingPage() {
  // Signed-in visitors go straight to their workspace.
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Bridge className="h-4.5 w-4.5 text-white" aria-hidden />
            </div>
            <span className="text-[16px] font-semibold tracking-[-0.005em] text-slate-900">
              {APP_NAME}
            </span>
          </div>
          <nav className="flex items-center gap-2" aria-label="Landing navigation">
            <Link href="/login" className={buttonStyles("secondary", "md")}>
              Sign in
            </Link>
            <Link href="/register" className={buttonStyles("primary", "md")}>
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
            <div>
              <Badge tone="brand" className="px-2.5 py-1">
                Team collaboration platform
              </Badge>
              <h1 className="mt-5 max-w-2xl text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-slate-900 sm:text-[44px]">
                Ship team projects with accountability built in
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-[22px] text-secondary">
                TaskBridge brings your projects, tasks, deadlines and contribution insights into one
                workspace — so every commitment is visible, every deadline has an owner, and every
                decision leaves a trail.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link href="/register" className={buttonStyles("primary", "md")}>
                  Create your workspace
                </Link>
                <Link href="/login" className={buttonStyles("secondary", "md")}>
                  Sign in to your team
                </Link>
              </div>
            </div>
            <HeroPreview />
          </div>
        </section>

        <section className="border-t border-border-subtle py-16" aria-label="Features">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-center text-[22px] font-semibold tracking-[-0.015em] text-slate-900">
              Everything your team needs to stay accountable
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-[13px] text-secondary">
              One workspace for planning, execution and honest retrospectives.
            </p>
            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card
                    key={feature.title}
                    className="p-5 transition-shadow duration-150 hover:shadow-md"
                  >
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-lg ${feature.tone}`}
                      aria-hidden
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <h3 className="mt-3.5 text-[15px] font-semibold tracking-[-0.005em] text-slate-900">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-[18px] text-secondary">
                      {feature.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t border-border-subtle">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-[13px] text-slate-400 sm:flex-row sm:px-6">
          <p>{APP_NAME} — team collaboration with accountability built in.</p>
          <p>
            <Link href="/login" className="font-medium text-secondary hover:text-slate-700">
              Sign in
            </Link>
            <span className="mx-2" aria-hidden>
              ·
            </span>
            <Link href="/register" className="font-medium text-secondary hover:text-slate-700">
              Create an account
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
