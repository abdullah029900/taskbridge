# Security

## Authentication

- **Passwords**: scrypt (N=16384 default, 64-byte key) with a per-user 16-byte random salt, constant-time comparison (`crypto.timingSafeEqual`). Raw passwords never touch the database or logs.
- **Sessions**: 256-bit random tokens, stored **hashed** (sha256) in the `sessions` table with a 30-day expiry. The browser holds only an `httpOnly`, `sameSite=lax`, `secure`-in-production cookie (`tb_session`). Logout deletes the server-side row; password reset deletes all sessions for the user.
- **One-time tokens** (email verification, password reset, invitations): same generate/hash pattern, single-use (`used_at`), short TTLs (24 h verification, 1 h reset, 7 d invitations). Re-issuing a token invalidates the previous unused one.
- **Forgot-password**: the response is identical whether or not the email exists ("If that email exists, a reset link has been sent") — no account enumeration.
- **Route protection**: `middleware.ts` redirects cookie-less requests away from app routes (cheap check); every server component calls `requireUser()` and every action re-validates the session against the database — the middleware is a UX optimization, never the security boundary.
- **Open-redirect guard**: `?next=` targets must start with `/`.

## Authorization

The permission matrix in `lib/constants.ts` is the single source of truth:

| Capability | OWNER | MANAGER | MEMBER | VIEWER |
| --- | :-: | :-: | :-: | :-: |
| workspace.update / delete / role changes | ✔ | | | |
| member.invite / remove | ✔ | ✔ | | |
| project.create / update / archive | ✔ | ✔ | | |
| task.create / update.any / delete | ✔ | ✔ | | |
| task.update.assigned (own status + actual hours) | ✔ | ✔ | ✔ | |
| comment / upload | ✔ | ✔ | ✔ | |
| feedback.create | ✔ | ✔ | ✔ | |
| analytics.view / activity.view | ✔ | ✔ | | |

Enforcement lives in `server/authz.ts` and is invoked by **every** server action and route handler:

- `requireWorkspace(workspaceId, userId, minRole?)` — resolves membership; **non-members get 404, not 403**, so the existence of other workspaces is never leaked.
- `requirePermission(…)` — matrix check on top of membership.
- `requireTask(taskId, userId)` → `canModifyTask(ctx, userId)` — assignee-scoped rule: a MEMBER may change only `status` and `actual_hours` of tasks assigned to them; title/assignee/priority/dates require MANAGER+.

Frontend role checks (hidden buttons, filtered nav) are cosmetic only. The same rules are re-tested against the real server actions in `tests/authz.test.ts` and `tests/projects-tasks.test.ts`.

## Data isolation (workspace-level)

1. **Application layer**: every query is scoped by `workspace_id` resolved from the caller's *membership*, never from client input. IDs arriving from the client (task/project/attachment ids) are re-resolved through the authorization chain before any read or write — manipulating an id from another workspace yields 404 and zero row changes (verified end-to-end in `tests/isolation.test.ts`, including via the kanban `moveTask` and attachment routes).
2. **Database layer (production)**: RLS policies on every table (`migrations/0001_taskbridge_init.sql`) restrict SELECT to workspace members via `is_workspace_member(entity, auth.uid())`; notifications are strictly owner-scoped. Writes are reserved for the service role used by the Next.js server. Even direct PostgREST/Data-API calls from a browser cannot cross workspace boundaries.

## Input validation

- **zod v4 schemas** (`server/validators.ts`) parse every action input: string lengths, enums (status/priority/role/dimension), date formats (`YYYY-MM-DD`), numeric ranges (hours 0–1000), email normalization (lowercased/trimmed).
- Client forms run the same schemas for instant feedback; the server never trusts the client copy.
- Task assignees must be **non-VIEWER members of the workspace**; project members must belong to the project's workspace — enforced server-side on every mutation.
- SQL: exclusively **prepared statements with bound parameters**; dynamic search text is LIKE-escaped (`tests/isolation.test.ts` + queries module).

## File security

- Uploads: authenticated + `attachment.upload` permission + valid task access; **10 MB hard cap** and a MIME allowlist (documents, images, video/mp4, archives, text) enforced before any byte is written; empty files rejected.
- Storage keys are random UUIDs generated server-side — client-supplied filenames never influence the storage path. The client addresses files only by attachment row id.
- Downloads (`GET /api/attachments/[id]`): session + workspace membership of the parent task re-checked on **every** request; served with `Content-Disposition: attachment`, `Cache-Control: private, no-store`. Non-members receive 404.
- Deletion: `attachment.delete` permission (OWNER/MANAGER) or the uploader themselves.
- Production driver: Amazon S3 with server-side encryption, private ACL, and (optionally) short-lived presigned GETs — never public buckets. Bucket names/keys never appear in client code.

## Secrets & configuration

- `.env` files are git-ignored; only `.env.example` (variable **names**) is committed.
- No AWS credentials, keys or tokens are hardcoded anywhere in the repository — `next.config.ts` only forwards the two **non-secret** Amplify build-time values (`AMPLIFY_BACKEND_URL`, `AMPLIFY_BACKEND_PUBLISHABLE_KEY`).
- Production secrets are managed with `aws amplifygen3 var set NAME --secret --scope BACKEND` (see [deployment.md](deployment.md)).
- In local dev, email flows surface links in the UI/console instead of sending mail — clearly labeled "Dev mode"; there is no production path that logs tokens.

## Audit logging

`activity_logs` is append-only: rows are created exclusively by `logActivity()` inside server actions (actor, action, entity type/id/label, jsonb metadata, timestamp). No application path can update or delete log rows, and the production grants give ordinary roles SELECT-only access within their workspace. Tests assert logs are written for project/task lifecycle events and that actor-notified rules hold (e.g. you are never notified for your own action).

## Reporting / responsible disclosure

Found a security issue in this project? Open a private GitHub Security Advisory on the repository (Security → Advisories → New draft security advisory) rather than a public issue.
