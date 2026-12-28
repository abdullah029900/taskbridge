# Architecture

## 1. System overview

TaskBridge is a full-stack Next.js 16 application using the **App Router** with a strict server/client split:

```
┌──────────────────────────────── Browser ────────────────────────────────┐
│  React 19 client components                                             │
│  • forms, dialogs, kanban DnD, charts (Recharts), toasts (sonner)       │
└───────────────▲───────────────────────────────────┬─────────────────────┘
                │ HTML (RSC payload)                │ fetch / form posts
┌───────────────┴───────────────────────────────────▼─────────────────────┐
│  Next.js server (Node runtime)                                          │
│                                                                         │
│  Server Components (read path)          Server Actions & Route Handlers │
│  app/(app)/**/page.tsx                  app/**/actions.ts               │
│    • requireUser() → session              • zod validation              │
│    • getActiveWorkspace(user)             • authz guard (permission)    │
│    • SQL queries via getDb()              • mutation + side effects     │
│    • render RSC HTML                        (notify, activity log,      │
│                                              revalidatePath)           │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ prepared statements
                        ┌───────▼────────┐        ┌──────────────────────┐
                        │  SQLite (dev)  │        │ PostgreSQL (prod)    │
                        │  server/db     │        │ Amplify Gen 3, RLS   │
                        └────────────────┘        └──────────────────────┘
```

### Read path (server components)

1. `middleware.ts` performs a cheap cookie-presence check and redirects unauthenticated visitors to `/login?next=…` (real validation still happens server-side).
2. The `(app)` layout calls `requireUser()` (DB-backed session) and `getActiveWorkspace(user)` (cookie → membership → fallback → default-workspace provisioning), runs the deadline-notification sweep, and provides `{ user, workspace, role, workspaces, unreadCount }` through `WorkspaceProvider`.
3. Pages query the database directly with prepared statements — no client-side data fetching for reads, no waterfall APIs.

### Write path (server actions)

Every mutation follows the same pipeline:

```
client form/dialog
  → server action (async function, "use server")
      1. requireUser()                 — session cookie → user row
      2. zod schema parse              — input validation
      3. authz guard                   — requireWorkspace / requirePermission /
                                         requireTask / canModifyTask
      4. SQL mutation (transactional where multi-statement)
      5. side effects: notify(), logActivity()
      6. revalidatePath()
      → ActionResult<{…}> | { ok:false, error }
  → toast + router.refresh()
```

The browser never receives raw SQL errors: `HttpError` messages and zod first-issues are returned as user-facing strings; anything unexpected is logged server-side and replaced with a generic message.

## 2. Database drivers

The **relational model is the product of record** and is identical across drivers:

| Environment | Driver | Files |
| --- | --- | --- |
| Local dev / CI / tests | SQLite via `better-sqlite3` (WAL, FK enforcement) | `server/db/schema.sql` |
| Production (Amplify Gen 3) | Managed PostgreSQL 17 (Aurora) with RLS | `migrations/0001_taskbridge_init.sql` |

`server/db/index.ts` resolves the active file from `DATABASE_PATH`; server modules only call `getDb()`. The PostgreSQL deployment uses the same table/column names, so SQL written against the dev driver ports with minimal dialect changes (the migration file is the canonical production DDL).

**Why not run PostgreSQL in dev?** Zero-setup onboarding (`npm install && npm run db:migrate`), offline-capable, and fast tests. The trade-off — no RLS locally — is compensated by the application-level authorization layer (below), which is the *only* path the Next.js app uses in either environment.

## 3. Authorization model (two layers)

1. **Application layer (always active, tested).** `server/authz.ts` + the permission matrix in `lib/constants.ts`. Every action resolves the caller's workspace membership and role, then checks the required permission. Non-members receive **404** (resource existence is not leaked). Assignee-scoped updates (`canModifyTask`) let a MEMBER change only `status`/`actual_hours` of their own tasks.
2. **Database layer (production, defense in depth).** The Amplify migration enables RLS on every table and opens SELECT only via `is_workspace_member(id, auth.uid())` policies; writes are reserved for the service role used by the server actions. Even a client that talks to the PostgREST Data API directly cannot read another workspace's rows.

## 4. Contribution Intelligence

`server/contrib.ts` is a **pure, unit-tested** metric engine. Pages fetch workspace-scoped rows and call `buildContributionReport(members, tasks, feedbacks)` which returns, per member, four **separate** metric groups (workload / completion / timeliness / feedback) plus team totals. Formulas and caveats ship with the data (`lib/constants.ts → CONTRIBUTION_METHODOLOGY`) and are rendered next to the numbers. There is intentionally no composite score — see `tests/contribution.test.ts` for the null-handling guarantees (e.g. no due dates ⇒ on-time rate is `null`, not 0%).

## 5. Notifications

Two mechanisms, both idempotent:

- **Event notifications** — written inline by the actions that cause them (assignment, status change, comment, invitation, feedback).
- **Sweep notifications** — deadline-approaching (≤ 3 days) and overdue notices are generated by `sweepDeadlineNotifications(workspaceId)` on dashboard loads. Each notice carries a `dedupe_key` (`overdue:<taskId>:<YYYY-MM-DD>`), so a sweep runs at most once per task per day regardless of page reloads.

## 6. File storage

`server/storage.ts` defines a driver interface. Local dev writes opaque UUID keys to `STORAGE_LOCAL_PATH`; the production driver maps `putFile`/`readFile`/`deleteFile` to S3 `PutObject` (SSE, private ACL) and presigned GETs. The client only ever sees attachment **row ids** — never bucket names or keys. Downloads are authorized per request in `app/api/attachments/[id]/route.ts`.

## 7. AWS services (production)

| Service | Role |
| --- | --- |
| **Amplify Gen 3 hosting** | Builds the Next.js app (SSR/ISR), serves it, manages preview/production environments, CI on every push |
| **Amplify managed PostgreSQL** | The production database; schema applied from `migrations/` during deploy; RLS enforced |
| **Better Auth (managed by Amplify)** | Email/password identity, sessions, verification & reset flows; users live in the app database |
| **PostgREST Data API** | Direct, RLS-guarded REST access to tables (defense in depth; the app primarily uses its own server actions) |
| **Amazon S3** | Attachment blobs under opaque keys (via the storage driver) |

Configuration lives in `amplify.jsonc`; the deployment runbook is [deployment.md](deployment.md).

## 8. Frontend architecture

- **Design system first**: `app/globals.css` defines Tailwind v4 `@theme` tokens (brand palette, status colors, shadows, radii). `components/ui/*` are the only primitives (button, input/field, card, badge, avatar, table, dialog, dropdown, tabs, skeleton); feature components compose them.
- **Server → client boundary**: pages are server components; interactivity lives in small client components (forms, kanban, charts, dialogs) that receive serializable props.
- **Kanban DnD**: HTML5 drag events (no dependency). `onDragStart` carries the task id; column `onDrop` optimistically moves the card, calls `moveTask`, and reverts via `router.refresh()` on failure.
- **Loading/empty/error states**: every route has `loading.tsx` skeletons; lists render `EmptyState` with contextual CTAs; `error.tsx` boundaries catch render failures.
- **Responsive**: sidebar collapses to a slide-over under `lg`; stat grids reflow 1→2→4 columns; tables scroll horizontally.

## 9. Testing strategy

- `tests/auth.test.ts` — hashing, tokens, sessions, registration validation
- `tests/authz.test.ts` — permission matrix, workspace guards, task-modify scopes
- `tests/isolation.test.ts` — cross-workspace attacks through real server actions (id manipulation) — all blocked with 404/permission errors and zero row changes
- `tests/projects-tasks.test.ts` — project/task creation, assignment, status side effects (`completed_at`, notifications, activity), role restrictions
- `tests/contribution.test.ts` — metric math incl. edge cases
- `tests/storage-files.test.ts` — storage guardrails + the attachment REST routes (upload validation, download authorization, deletion rights, cross-workspace 404s)

All tests run the **real** server actions and route handlers against an isolated database with only `next/headers`/`next/cache`/`next/navigation` mocked — so authorization behavior is tested, not simulated. `scripts/smoke.ts` additionally smoke-tests every rendered page over HTTP.
