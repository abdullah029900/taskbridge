# TaskBridge

**Smart team collaboration & accountability platform** — projects, tasks, kanban, contribution analytics, notifications and file management in one premium SaaS-style web app.

Built for university teams, software teams, small businesses and freelancers who need to answer: *who is doing what, by when, and how did it go?*

![Stack](https://img.shields.io/badge/Next.js-16-black) ![TS](https://img.shields.io/badge/TypeScript-strict-blue) ![DB](https://img.shields.io/badge/PostgreSQL-Ready-336791) ![AWS](https://img.shields.io/badge/AWS%20Amplify-Gen%203-FF9900)

---

## Features

| Module | What you get |
| --- | --- |
| **Dashboard** | Live stats (projects, pending/overdue tasks, completed this week), task-completion donut, 14-day productivity chart, project progress, upcoming deadlines, activity feed — all computed from real records |
| **Workspaces** | Create/edit/delete workspaces, invite by email or join code, member management, role assignment, workspace switching |
| **Projects** | Full lifecycle (planning → active → on-hold → completed → archived), priority, deadlines, members & project managers, per-project activity |
| **Tasks** | Kanban board with **drag-and-drop status sync**, table view with server-side pagination, filters (project/assignee/priority/status/search/my-tasks), comments, attachments, estimated vs actual hours |
| **Team** | Member profiles with assigned/completed/pending/overdue breakdowns and linked projects |
| **Contribution Intelligence** | The distinctive feature: **separate** Workload / Completion / Timeliness / Peer-feedback metrics with visible formulas — deliberately **no composite productivity score** |
| **Notifications** | Assignment, status change, comments, deadline-approaching & overdue sweeps (idempotent), invitation, feedback — with an in-app center |
| **Activity history** | Server-generated, append-only audit log (user, action, entity, timestamp) |
| **Files** | Validated uploads (10 MB cap, MIME allowlist), authorized downloads, opaque storage keys |
| **Auth** | Email/password register, login, logout, forgot/reset password, email verification, protected routes, DB-backed sessions |

## Technology stack

- **Frontend:** Next.js 16 (App Router, server components + server actions), React 19, TypeScript (strict), Tailwind CSS v4, lucide-react, Recharts, sonner
- **Backend:** Next.js server actions + route handlers, zod v4 validation, scrypt password hashing, httpOnly session cookies
- **Database:** PostgreSQL schema with **row-level security** (`migrations/0001_taskbridge_init.sql`). Local development runs the identical relational model on SQLite (`better-sqlite3`) so the app works with zero cloud setup; see [docs/architecture.md](docs/architecture.md#database-drivers) for how the driver swap works
- **Cloud:** AWS Amplify **Gen 3** (managed PostgreSQL + Better Auth + PostgREST Data API + hosting) — [`amplify.jsonc`](amplify.jsonc), [docs/deployment.md](docs/deployment.md)
- **Tests:** Vitest — 67 tests covering auth, authorization, workspace isolation, project/task flows, contribution math and file permissions

## Quick start (local)

```bash
git clone https://github.com/abdullah029900/TaskBridge.git
cd TaskBridge
npm install
cp .env.example .env          # defaults work for local dev
npm run db:migrate            # create the SQLite schema
npm run db:seed               # realistic demo data (optional)
npm run dev                   # http://localhost:3000
```

### Demo accounts (after `npm run db:seed`)

| Email | Password | Role |
| --- | --- | --- |
| abdullah@taskbridge.dev | `Password123` | Workspace Owner |
| sara@taskbridge.dev | `Password123` | Project Manager |
| bilal@taskbridge.dev | `Password123` | Team Member |
| hina@taskbridge.dev | `Password123` | Team Member |
| usman@taskbridge.dev | `Password123` | Team Member (+ owner of the 2nd workspace) |
| client@taskbridge.dev | `Password123` | Viewer (read-only) |

The seed creates 2 workspaces, 5 projects, 23 tasks across all statuses (including overdue and due-soon), comments, peer feedback and 54 activity records — so every dashboard number and chart is real.

> **Email delivery in local dev:** there is no mailer, so verification/reset/invite links are surfaced in the UI ("Dev mode" box) and in the server console. Wire a real provider before production.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` over the whole repo |
| `npm test` | Run the Vitest suite (67 tests) |
| `npm run db:migrate` | Apply the schema (SQLite dev driver) |
| `npm run db:seed` | Reset + seed demo data |

## Documentation

- [docs/architecture.md](docs/architecture.md) — system architecture, data flow, AWS services
- [docs/database-schema.md](docs/database-schema.md) — tables, relationships, constraints, indexes
- [docs/security.md](docs/security.md) — authentication, authorization, data isolation, storage security
- [docs/deployment.md](docs/deployment.md) — GitHub + AWS Amplify Gen 3 deployment runbook

## Screenshots

The app is live in development at `http://localhost:3000` after the quick start:

- **Dashboard** — welcome header, 6 stat cards, completion donut + 14-day productivity bar chart, project progress, deadlines, activity feed
- **Tasks → Board** — 5-column kanban; drag a card between columns and the status persists (optimistic update + server sync)
- **Tasks → Table** — server-side pagination, filters, priority/deadline sorting
- **Analytics** — contribution cards per member with the four metric groups and methodology callout
- **Team → member** — profile, task lists, peer feedback form with star ratings

## Project structure

```
taskbridge/
├── app/
│   ├── (auth)/            # login, register, forgot/reset password, verify email
│   ├── (app)/             # authenticated shell
│   │   ├── dashboard/     # overview + charts
│   │   ├── workspaces/    # workspace & member management
│   │   ├── projects/      # project list + detail
│   │   ├── tasks/         # kanban board, table view, task detail
│   │   ├── team/          # member list + profiles
│   │   ├── analytics/     # contribution intelligence
│   │   ├── notifications/ # notification center
│   │   └── settings/      # profile, password, verification
│   ├── api/attachments/   # upload / authorized download / delete
│   └── page.tsx           # public landing
├── components/            # ui/ primitives, layout/, dashboard/, tasks/, projects/, team/, analytics/, attachments/, shared/
├── lib/                   # constants (permission matrix), utils, workspace, dashboard
├── server/                # db (SQLite driver + migrations), auth, session, authz,
│                          # activity, notify, storage, contrib, validators
├── types/                 # shared domain types
├── migrations/            # PostgreSQL + RLS schema for Amplify Gen 3
├── tests/                 # Vitest suite (6 files, 67 tests)
├── scripts/               # seed + smoke tests
├── amplify.jsonc          # AWS Amplify Gen 3 backend config
└── docs/                  # architecture, database, security, deployment
```

## Roles & permissions (enforced server-side)

| Capability | Owner | Manager | Member | Viewer |
| --- | :-: | :-: | :-: | :-: |
| Manage workspace settings / delete | ✔ | | | |
| Invite & remove members, assign roles | ✔ | ✔ (no role changes) | | |
| Create / edit / archive projects | ✔ | ✔ | | |
| Create tasks, assign, delete | ✔ | ✔ | | |
| Update own assigned task status & hours | ✔ | ✔ | ✔ | |
| Comment & upload files | ✔ | ✔ | ✔ | |
| Submit peer feedback | ✔ | ✔ | ✔ | |
| View analytics & activity logs | ✔ | ✔ | | |
| View projects / tasks | ✔ | ✔ | ✔ | ✔ |

The matrix lives in [`lib/constants.ts`](lib/constants.ts) and is enforced by [`server/authz.ts`](server/authz.ts) on **every** server action and API route — frontend checks only hide buttons.

## Contribution analytics methodology (the short version)

1. **Workload** — assigned tasks + estimated hours as a share of the team total. *Context, not performance.*
2. **Completion** — completed ÷ assigned. Depends on workload mix and task difficulty.
3. **Timeliness** — on-time rate over completed tasks **with** a due date (no due date ⇒ excluded, never counted as failure), overdue count, average cycle time, average lateness.
4. **Peer feedback** — mean 1–5 rating across 4 dimensions; samples under 3 ratings are flagged, not averaged into silence.

TaskBridge deliberately does **not** compute a single "productivity score". The full methodology (formulas + caveats) is rendered in the app (Analytics → "How each metric is calculated") and specified in [`server/contrib.ts`](server/contrib.ts), which is unit-tested in [`tests/contribution.test.ts`](tests/contribution.test.ts).

## License

MIT — see your fork settings; this repo is a portfolio/capstone project.
