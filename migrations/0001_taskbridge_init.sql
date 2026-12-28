-- ═══════════════════════════════════════════════════════════════════════
-- TaskBridge — 0001 · PostgreSQL baseline schema for AWS Amplify Gen 3
-- ═══════════════════════════════════════════════════════════════════════
-- Applied by: `aws amplifygen3 deploy` (migrations/ is picked up automatically)
-- or locally:  aws amplifygen3 db query --file migrations/0001_taskbridge_init.sql
--
-- Amplify Gen 3 facts this migration is written against (verified against
-- the Gen 3 platform, Nov 2026):
--   • PostgreSQL 17 (Aurora, managed by Amplify — invisible in your account)
--   • Row-Level Security is FORCE-enabled on every new table; you cannot
--     opt out. A table with no policy returns nothing to anon/authenticated.
--   • Roles: anon, authenticated, service_role (bypasses RLS).
--   • auth.uid() / auth.jwt() / auth.role() read the caller identity.
--   • NOTHING is granted to anon/authenticated until you GRANT it here.
--
-- Application architecture: the Next.js app performs all mutations through
-- its server actions (running with service_role semantics, applying the
-- tested application-level authorization in server/authz.ts). The RLS
-- policies below additionally protect DIRECT database access (PostgREST /
-- Data API) so workspace isolation holds even if a client talks to the
-- Data API directly. Defense in depth.
-- ═══════════════════════════════════════════════════════════════════════

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Helper functions ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_workspace_member(p_workspace uuid, p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace AND user_id = p_user
  );
$$;

CREATE OR REPLACE FUNCTION public.workspace_role(p_workspace uuid, p_user uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT m.role::text FROM public.workspace_members m
  WHERE m.workspace_id = p_workspace AND m.user_id = p_user;
$$;

-- ── Domain tables ───────────────────────────────────────────────────────
-- Identity (email/password, sessions) is managed by Amplify's Better Auth
-- integration; `users` here stores TaskBridge profile data keyed by the
-- auth user id (UUID). A post-login sync upserts the profile row.

CREATE TABLE public.users (
  id            uuid PRIMARY KEY,                    -- Better Auth user id
  email         text NOT NULL UNIQUE,
  name          text NOT NULL,
  avatar_color  text NOT NULL DEFAULT '#4f46e5',
  email_verified boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.workspaces (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (length(name) BETWEEN 2 AND 80),
  slug        text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  owner_id    uuid NOT NULL REFERENCES public.users(id),
  invite_code text NOT NULL UNIQUE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.workspace_members (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role         text NOT NULL CHECK (role IN ('OWNER','MANAGER','MEMBER','VIEWER')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id)
);
CREATE INDEX idx_wm_user ON public.workspace_members(user_id);

CREATE TABLE public.invitations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email        text NOT NULL,
  role         text NOT NULL CHECK (role IN ('MANAGER','MEMBER','VIEWER')),
  token_hash   text NOT NULL UNIQUE,
  status       text NOT NULL DEFAULT 'PENDING'
               CHECK (status IN ('PENDING','ACCEPTED','REVOKED','EXPIRED')),
  invited_by   uuid NOT NULL REFERENCES public.users(id),
  expires_at   timestamptz NOT NULL,
  accepted_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_invitations_ws ON public.invitations(workspace_id, status);

CREATE TABLE public.projects (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name         text NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
  description  text NOT NULL DEFAULT '',
  status       text NOT NULL DEFAULT 'PLANNING'
               CHECK (status IN ('PLANNING','ACTIVE','ON_HOLD','COMPLETED','ARCHIVED')),
  priority     text NOT NULL DEFAULT 'MEDIUM'
               CHECK (priority IN ('LOW','MEDIUM','HIGH','CRITICAL')),
  start_date   date,
  end_date     date,
  owner_id     uuid NOT NULL REFERENCES public.users(id),
  created_by   uuid NOT NULL REFERENCES public.users(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX idx_projects_ws ON public.projects(workspace_id, status);

CREATE TABLE public.project_members (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role       text NOT NULL DEFAULT 'MEMBER' CHECK (role IN ('MANAGER','MEMBER')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);
CREATE INDEX idx_pm_user ON public.project_members(user_id);

CREATE TABLE public.tasks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title           text NOT NULL CHECK (length(title) BETWEEN 2 AND 160),
  description     text NOT NULL DEFAULT '',
  assignee_id     uuid REFERENCES public.users(id) ON DELETE SET NULL,
  created_by      uuid NOT NULL REFERENCES public.users(id),
  status          text NOT NULL DEFAULT 'BACKLOG'
                  CHECK (status IN ('BACKLOG','TODO','IN_PROGRESS','IN_REVIEW','COMPLETED')),
  priority        text NOT NULL DEFAULT 'MEDIUM'
                  CHECK (priority IN ('LOW','MEDIUM','HIGH','URGENT')),
  start_date      date,
  due_date        date,
  estimated_hours numeric(7,2) CHECK (estimated_hours IS NULL OR estimated_hours >= 0),
  actual_hours    numeric(7,2) CHECK (actual_hours IS NULL OR actual_hours >= 0),
  position        integer NOT NULL DEFAULT 0,
  completed_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_tasks_ws       ON public.tasks(workspace_id, status);
CREATE INDEX idx_tasks_project  ON public.tasks(project_id, status, position);
CREATE INDEX idx_tasks_assignee ON public.tasks(assignee_id, status);
CREATE INDEX idx_tasks_due      ON public.tasks(due_date) WHERE status <> 'COMPLETED';

CREATE TABLE public.task_comments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id    uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  author_id  uuid NOT NULL REFERENCES public.users(id),
  body       text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_comments_task ON public.task_comments(task_id);

CREATE TABLE public.task_attachments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id     uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.users(id),
  file_name   text NOT NULL,
  file_key    text NOT NULL UNIQUE,               -- opaque S3 key, never a client path
  mime_type   text NOT NULL,
  size_bytes  bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_attachments_task ON public.task_attachments(task_id);

CREATE TABLE public.notifications (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  type         text NOT NULL CHECK (type IN (
                 'TASK_ASSIGNED','TASK_STATUS_CHANGED','TASK_COMMENTED','PROJECT_ADDED',
                 'DEADLINE_APPROACHING','OVERDUE','INVITATION','FEEDBACK_RECEIVED')),
  title        text NOT NULL,
  body         text NOT NULL DEFAULT '',
  link         text NOT NULL DEFAULT '',
  dedupe_key   text UNIQUE,
  read_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user ON public.notifications(user_id, read_at);

-- Activity logs are append-only audit records. Ordinary users can only
-- SELECT within their workspaces — INSERT/UPDATE/DELETE are never granted
-- to anon/authenticated (only the app's service role writes them).
CREATE TABLE public.activity_logs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id   uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  actor_id     uuid REFERENCES public.users(id) ON DELETE SET NULL,
  action       text NOT NULL,
  entity_type  text NOT NULL,
  entity_id    text NOT NULL,
  entity_label text NOT NULL DEFAULT '',
  metadata     jsonb NOT NULL DEFAULT '{}',
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_activity_ws ON public.activity_logs(workspace_id, created_at DESC);

CREATE TABLE public.peer_feedback (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id       uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  from_user_id  uuid NOT NULL REFERENCES public.users(id),
  to_user_id    uuid NOT NULL REFERENCES public.users(id),
  dimension     text NOT NULL
                CHECK (dimension IN ('QUALITY','RELIABILITY','COLLABORATION','COMMUNICATION')),
  rating        integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, from_user_id, to_user_id, dimension),
  CHECK (from_user_id <> to_user_id)
);
CREATE INDEX idx_feedback_to ON public.peer_feedback(to_user_id, workspace_id);

-- ── Row-Level Security (Gen 3 force-enables it; policies below open access
--     ONLY to workspace members — this is the workspace isolation layer) ──

ALTER TABLE public.users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_comments     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_attachments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.peer_feedback     ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read anyone's public profile (name/avatar for
-- collaboration) but only update their own.
CREATE POLICY users_select ON public.users
  FOR SELECT TO authenticated USING (true);
CREATE POLICY users_update_self ON public.users
  FOR UPDATE TO authenticated USING (id = auth.uid());

-- Workspaces: visible to members only.
CREATE POLICY workspaces_select ON public.workspaces
  FOR SELECT TO authenticated USING (public.is_workspace_member(id, auth.uid()));

-- Membership rows: visible within a workspace you belong to.
CREATE POLICY wm_select ON public.workspace_members
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));

-- Invitations: members of the workspace see its invitations.
CREATE POLICY invitations_select ON public.invitations
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));

-- Projects / project members.
CREATE POLICY projects_select ON public.projects
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));
CREATE POLICY pm_select ON public.project_members
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.projects p
                 WHERE p.id = project_id
                   AND public.is_workspace_member(p.workspace_id, auth.uid())));

-- Tasks, comments, attachments: workspace members only.
CREATE POLICY tasks_select ON public.tasks
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));
CREATE POLICY comments_select ON public.task_comments
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tasks t
                 WHERE t.id = task_id
                   AND public.is_workspace_member(t.workspace_id, auth.uid())));
CREATE POLICY attachments_select ON public.task_attachments
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tasks t
                 WHERE t.id = task_id
                   AND public.is_workspace_member(t.workspace_id, auth.uid())));

-- Notifications: strictly your own.
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated USING (user_id = auth.uid());

-- Activity logs: read-only for workspace members (audit trail).
CREATE POLICY activity_select ON public.activity_logs
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));

-- Peer feedback: visible to workspace members.
CREATE POLICY feedback_select ON public.peer_feedback
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid()));

-- ── Grants (Gen 3 grants nothing by default) ────────────────────────────
-- Reads for authenticated via the policies above; writes stay with the
-- service role (used by the Next.js server actions, which enforce the
-- fine-grained permission matrix before writing).

GRANT SELECT ON public.users, public.workspaces, public.workspace_members,
  public.invitations, public.projects, public.project_members, public.tasks,
  public.task_comments, public.task_attachments, public.notifications,
  public.activity_logs, public.peer_feedback
TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT UPDATE (name, avatar_color, updated_at) ON public.users TO authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;

-- anon gets nothing.
