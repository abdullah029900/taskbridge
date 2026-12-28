# Database schema

Canonical production DDL: [`migrations/0001_taskbridge_init.sql`](../migrations/0001_taskbridge_init.sql) (PostgreSQL + RLS).
Local dev mirror: [`server/db/schema.sql`](../server/db/schema.sql) (SQLite).

Identifiers are UUIDs in production (hex strings in the SQLite dev driver). All timestamps are UTC ISO-8601.

## Entity relationship overview

```
users ──┬──< workspace_members >──┬── workspaces ──┬──< projects ──< project_members >── users
        │                          │                │        │
        │                          │                │        └──< tasks ──< task_comments
        │                          │                │                 │   └─< task_attachments
        │                          │                │                 └──< peer_feedback
        │                          ├──< invitations │
        │                          ├──< activity_logs (project_id nullable)
        └──< notifications (workspace_id nullable)
```

A user's profile is stored once (`users`); membership rows reference it — no denormalized user copies anywhere.

## Tables

### users
| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid PK | Better Auth user id (production) |
| email | text | `UNIQUE`, case-insensitive (SQLite `COLLATE NOCASE`) |
| name | text | 2–80 chars |
| avatar_color | text | hex color |
| email_verified | boolean | |
| created_at / updated_at | timestamptz | |

### workspaces
| Column | Type | Constraints |
| --- | --- | --- |
| id | uuid PK | |
| name | text | 2–80 chars |
| slug | text | `UNIQUE` (URL-safe, deduplicated) |
| description | text | |
| owner_id | uuid FK → users | |
| invite_code | text | `UNIQUE`, 8-char unambiguous alphabet |
| created_at / updated_at | | |

### workspace_members
| Column | Constraints |
| --- | --- |
| id | PK |
| workspace_id | FK → workspaces `ON DELETE CASCADE` |
| user_id | FK → users `ON DELETE CASCADE` |
| role | CHECK `OWNER | MANAGER | MEMBER | VIEWER` |
| created_at | |

`UNIQUE (workspace_id, user_id)` — one role per user per workspace. Index on `user_id` (switcher queries).

### invitations
| Column | Constraints |
| --- | --- |
| workspace_id | FK → workspaces CASCADE |
| email | invitee email |
| role | CHECK `MANAGER | MEMBER | VIEWER` (cannot invite an OWNER) |
| token_hash | `UNIQUE` — sha256 of the invitation token (raw token never stored) |
| status | CHECK `PENDING | ACCEPTED | REVOKED | EXPIRED` |
| invited_by | FK → users |
| expires_at / accepted_at / created_at | |

### projects
| Column | Constraints |
| --- | --- |
| workspace_id | FK → workspaces CASCADE |
| name | 2–120 chars |
| status | CHECK `PLANNING | ACTIVE | ON_HOLD | COMPLETED | ARCHIVED` |
| priority | CHECK `LOW | MEDIUM | HIGH | CRITICAL` |
| start_date / end_date | date, `end >= start` (production CHECK) |
| owner_id, created_by | FK → users |

Index `(workspace_id, status)`. Projects are **archived, never hard-deleted** (accountability).

### project_members
`UNIQUE (project_id, user_id)`; role CHECK `MANAGER | MEMBER`; CASCADE on both sides. Every member must belong to the project's workspace (enforced at the application layer; production additionally via the RLS policy chain).

### tasks
| Column | Constraints |
| --- | --- |
| workspace_id / project_id | FKs, CASCADE on project delete |
| title | 2–160 chars |
| assignee_id | FK → users `ON DELETE SET NULL` (work survives member deletion) |
| created_by | FK → users |
| status | CHECK `BACKLOG | TODO | IN_PROGRESS | IN_REVIEW | COMPLETED` |
| priority | CHECK `LOW | MEDIUM | HIGH | URGENT` |
| start_date / due_date | date |
| estimated_hours / actual_hours | numeric ≥ 0 |
| position | integer — kanban order within `(workspace_id, status)` |
| completed_at | set on transition to COMPLETED, cleared on reopen |

Indexes: `(workspace_id, status)`, `(project_id, status, position)`, `(assignee_id, status)`, partial on `due_date WHERE status <> 'COMPLETED'` (production).

### task_comments
FK `task_id` CASCADE; `author_id` FK → users; body 1–2000 chars; index on `task_id`.

### task_attachments
| Column | Constraints |
| --- | --- |
| task_id | FK CASCADE |
| uploaded_by | FK → users |
| file_name | original filename (display only) |
| file_key | `UNIQUE` opaque storage key — never derived from client input |
| mime_type | allowlist enforced by `server/storage.ts` |
| size_bytes | 1 B … 10 MB CHECK |

### notifications
| Column | Constraints |
| --- | --- |
| user_id | FK → users CASCADE (recipient) |
| workspace_id | nullable FK CASCADE |
| type | CHECK — 8 notification types |
| title / body / link | display fields |
| dedupe_key | `UNIQUE` — powers idempotent deadline/overdue sweeps |
| read_at | null until read |

Index `(user_id, read_at)`.

### activity_logs — append-only audit trail
| Column | Constraints |
| --- | --- |
| workspace_id | FK CASCADE |
| project_id | nullable FK `ON DELETE SET NULL` |
| actor_id | nullable FK `ON DELETE SET NULL` (system actions survive user deletion) |
| action | dotted key (`task.status_changed`, `member.invited`, …) |
| entity_type / entity_id / entity_label | what was touched |
| metadata | jsonb (e.g. `{from, to}` for status changes) |

Index `(workspace_id, created_at DESC)`. Rows are only INSERTed by the server; ordinary users have SELECT-only grants (production) and no mutation path exists in the application.

### peer_feedback
| Column | Constraints |
| --- | --- |
| workspace_id | FK CASCADE |
| task_id | nullable FK `ON DELETE SET NULL` (general vs task-scoped feedback) |
| from_user_id / to_user_id | FKs → users |
| dimension | CHECK `QUALITY | RELIABILITY | COLLABORATION | COMMUNICATION` |
| rating | CHECK 1–5 |
| comment | ≤ 1000 chars |

`UNIQUE (task_id, from_user_id, to_user_id, dimension)` — one rating per giver/recipient/dimension/task. `CHECK (from_user_id <> to_user_id)` (production).

## Deletion behavior summary

| Action | Cascade effect |
| --- | --- |
| Delete workspace | members, invitations, projects (→ tasks → comments/attachments), notifications, activity logs, feedback |
| Delete project | tasks + comments + attachment rows (files removed from storage by the action) |
| Delete task | comments, attachment rows (+ blobs) — performed by `deleteTask` |
| Delete user (production) | memberships cascade; tasks keep `assignee_id = NULL`; activity actor becomes NULL (audit preserved) |

## Schema versioning

- **SQLite dev driver**: `runMigrations()` in `server/db/migrate.ts` stores the version in `PRAGMA user_version`; baseline = full `schema.sql`; later migrations = numbered files in `server/db/migrations/`.
- **PostgreSQL production**: timestamped files in `migrations/` are applied by `aws amplifygen3 deploy` in order, exactly once, per environment (each environment — preview/production — has its own database).

## Row-level security (production)

RLS is force-enabled on every table by Amplify Gen 3. The migration opens access **only** through these policies:

| Table | Policy |
| --- | --- |
| users | anyone authenticated may read profiles; update only own row |
| workspaces, workspace_members, invitations, projects, project_members, tasks, task_comments, task_attachments, peer_feedback | `SELECT` requires `is_workspace_member(<workspace>, auth.uid())` (directly or via the parent task/project) |
| notifications | `SELECT`/`UPDATE(read_at)` strictly `user_id = auth.uid()` |
| activity_logs | `SELECT` for workspace members; no user-level write grants |

`is_workspace_member` and `workspace_role` are `SECURITY DEFINER` functions pinned to `search_path = ''`. Writes flow exclusively through the Next.js server (service role), which applies the application-level permission matrix first — two independent layers of isolation, both tested (see [security.md](security.md)).
