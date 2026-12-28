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
} from "lucide-react";
import { getSessionUser } from "@/server/session";
import { APP_NAME } from "@/lib/constants";
import { buttonStyles } from "@/components/ui/button";

const FEATURES = [
  {
    icon: KanbanSquare,
    title: "Kanban task board",
    description:
      "Organize work across backlog, in progress, review and done. Drag cards between columns, set priorities and track estimated versus actual hours.",
  },
  {
    icon: FolderKanban,
    title: "Project workspaces",
    description:
      "Group tasks into projects with owners, priorities, start and end dates, and per-project membership so the right people stay in the loop.",
  },
  {
    icon: BarChart3,
    title: "Contribution analytics",
    description:
      "Workload, completion, timeliness and peer feedback are reported side by side — with the methodology in the open, never blended into a single score.",
  },
  {
    icon: Bell,
    title: "Deadline accountability",
    description:
      "Automatic reminders as due dates approach, overdue alerts, and a dashboard of upcoming deadlines so commitments never slip silently.",
  },
  {
    icon: Users,
    title: "Team management",
    description:
      "Invite teammates by email or invite code, assign workspace roles, and keep a clear activity trail of who changed what, and when.",
  },
  {
    icon: ShieldCheck,
    title: "Role-based access",
    description:
      "Owners, managers, members and viewers each get exactly the permissions they need — enforced on the server for every action.",
  },
] as const;

export default async function LandingPage() {
  // Signed-in visitors go straight to their workspace.
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-100">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600">
              <Bridge className="h-5 w-5 text-white" aria-hidden />
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-900">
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
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center sm:px-6 sm:pt-24">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-600">
            Team collaboration platform
          </p>
          <h1 className="mx-auto mt-4 max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Ship team projects with accountability built in
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 sm:text-lg">
            TaskBridge brings your projects, tasks, deadlines and contribution insights into one
            workspace — so every commitment is visible, every deadline has an owner, and every
            decision leaves a trail.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className={buttonStyles("primary", "md", "w-full sm:w-auto")}>
              Create your workspace
            </Link>
            <Link href="/login" className={buttonStyles("secondary", "md", "w-full sm:w-auto")}>
              Sign in to your team
            </Link>
          </div>
        </section>

        <section className="border-t border-slate-100 bg-canvas py-16" aria-label="Features">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-semibold tracking-tight text-slate-900">
              Everything your team needs to stay accountable
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-500">
              One workspace for planning, execution and honest retrospectives.
            </p>
            <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-xl border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] transition-shadow hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                      <Icon className="h-5 w-5 text-brand-600" aria-hidden />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-slate-900">{feature.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t border-slate-100">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p>
            {APP_NAME} — team collaboration with accountability built in.
          </p>
          <p>
            <Link href="/login" className="font-medium text-slate-500 hover:text-slate-700">
              Sign in
            </Link>
            <span className="mx-2" aria-hidden>
              ·
            </span>
            <Link href="/register" className="font-medium text-slate-500 hover:text-slate-700">
              Create an account
            </Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
