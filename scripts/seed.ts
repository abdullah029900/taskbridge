/**
 * Seed the local dev database with realistic demo data.
 * Usage: npm run db:seed
 *
 * Creates 6 users, 2 workspaces, 5 projects, ~25 tasks with varied statuses
 * and dates (overdue / due-soon / completed-this-week), comments, peer
 * feedback and activity history.
 *
 * Demo logins (all passwords: Password123):
 *   abdullah@taskbridge.dev    — OWNER  of "TaskBridge Product Team"
 *   sara@taskbridge.dev        — MANAGER
 *   bilal@taskbridge.dev       — MEMBER
 *   hina@taskbridge.dev        — MEMBER
 *   usman@taskbridge.dev       — MEMBER + OWNER of "CS-491 Semester Project"
 *   client@taskbridge.dev      — VIEWER
 */
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { hashPassword, newId } from "../server/auth";

const DB_PATH =
  process.env.DATABASE_PATH ?? path.join(process.cwd(), ".data", "taskbridge.db");

const DAY = 86_400_000;
const now = Date.now();
const iso = (t: number) => new Date(t).toISOString();
const day = (offsetDays: number) => iso(now + offsetDays * DAY).slice(0, 10);

interface Row {
  [k: string]: string | number | null;
}

function run() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (fs.existsSync(DB_PATH)) fs.rmSync(DB_PATH);
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname, "../server/db/schema.sql"), "utf8"));
  db.pragma("user_version = 1");

  const insert = (table: string, row: Row) => {
    const keys = Object.keys(row);
    db.prepare(
      `INSERT INTO ${table} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`
    ).run(...keys.map((k) => row[k]));
  };
  const ts = (offsetDays: number) => iso(now + offsetDays * DAY);

  // ── Users ──────────────────────────────────────────────────────────
  const pw = hashPassword("Password123");
  const users = [
    { id: newId(), email: "abdullah@taskbridge.dev", name: "M. Abdullah Abbasi", color: "#4f46e5" },
    { id: newId(), email: "sara@taskbridge.dev", name: "Sara Ahmed", color: "#0891b2" },
    { id: newId(), email: "bilal@taskbridge.dev", name: "Bilal Hassan", color: "#059669" },
    { id: newId(), email: "hina@taskbridge.dev", name: "Hina Raza", color: "#db2777" },
    { id: newId(), email: "usman@taskbridge.dev", name: "Usman Tariq", color: "#d97706" },
    { id: newId(), email: "client@taskbridge.dev", name: "Ayesha (Client)", color: "#7c3aed" },
  ];
  for (const u of users) {
    insert("users", {
      id: u.id, email: u.email, name: u.name, password_hash: pw,
      avatar_color: u.color, email_verified: 1,
      created_at: ts(-90), updated_at: ts(-90),
    });
  }
  const [abdullah, sara, bilal, hina, usman, client] = users.map((u) => u.id);

  // ── Workspaces + memberships ───────────────────────────────────────
  const ws1 = newId();
  const ws2 = newId();
  insert("workspaces", {
    id: ws1, name: "TaskBridge Product Team", slug: "taskbridge-product-team",
    description: "Building the TaskBridge platform itself — dogfooding every feature.",
    owner_id: abdullah, invite_code: "TBPROD24", created_at: ts(-80), updated_at: ts(-3),
  });
  insert("workspaces", {
    id: ws2, name: "CS-491 Semester Project", slug: "cs-491-semester-project",
    description: "Final-year software engineering project workspace.",
    owner_id: usman, invite_code: "CS491XYZ", created_at: ts(-40), updated_at: ts(-10),
  });
  const members1: Array<[string, string]> = [
    [abdullah, "OWNER"], [sara, "MANAGER"], [bilal, "MEMBER"],
    [hina, "MEMBER"], [usman, "MEMBER"], [client, "VIEWER"],
  ];
  for (const [uid, role] of members1) {
    insert("workspace_members", {
      id: newId(), workspace_id: ws1, user_id: uid, role, created_at: ts(-75),
    });
  }
  insert("workspace_members", {
    id: newId(), workspace_id: ws2, user_id: usman, role: "OWNER", created_at: ts(-40),
  });
  insert("workspace_members", {
    id: newId(), workspace_id: ws2, user_id: abdullah, role: "MEMBER", created_at: ts(-39),
  });

  // ── Projects (workspace 1) ─────────────────────────────────────────
  const mkProject = (
    name: string, description: string, status: string, priority: string,
    start: number, end: number, owner: string
  ) => {
    const id = newId();
    insert("projects", {
      id, workspace_id: ws1, name, description, status, priority,
      start_date: day(start), end_date: day(end), owner_id: owner, created_by: abdullah,
      created_at: ts(start), updated_at: ts(-2),
    });
    insert("project_members", {
      id: newId(), project_id: id, user_id: owner, role: "MANAGER", created_at: ts(start),
    });
    insert("activity_logs", {
      id: newId(), workspace_id: ws1, project_id: id, actor_id: abdullah,
      action: "project.created", entity_type: "project", entity_id: id,
      entity_label: name, metadata: "{}", created_at: ts(start),
    });
    return id;
  };

  const pWeb = mkProject(
    "Website Redesign",
    "New marketing site: design system, CMS integration, and performance budget.",
    "ACTIVE", "HIGH", -21, 14, sara
  );
  const pMobile = mkProject(
    "Mobile App MVP",
    "React Native MVP with offline sync and push notifications.",
    "PLANNING", "CRITICAL", -7, 42, sara
  );
  const pApi = mkProject(
    "API v2 Migration",
    "Move public REST endpoints to v2 with cursor pagination and rate limiting.",
    "ON_HOLD", "MEDIUM", -35, 28, abdullah
  );
  const pQ4 = mkProject(
    "Q4 Marketing Site",
    "Landing pages for the Q4 launch campaign.",
    "COMPLETED", "LOW", -70, -25, hina
  );

  for (const uid of [abdullah, bilal, hina, usman]) {
    insert("project_members", { id: newId(), project_id: pWeb, user_id: uid, role: "MEMBER", created_at: ts(-20) });
  }
  insert("project_members", { id: newId(), project_id: pMobile, user_id: bilal, role: "MEMBER", created_at: ts(-6) });
  insert("project_members", { id: newId(), project_id: pMobile, user_id: usman, role: "MEMBER", created_at: ts(-6) });
  insert("project_members", { id: newId(), project_id: pApi, user_id: hina, role: "MEMBER", created_at: ts(-30) });
  insert("project_members", { id: newId(), project_id: pQ4, user_id: bilal, role: "MEMBER", created_at: ts(-68) });

  // ── Tasks ──────────────────────────────────────────────────────────
  let pos = 0;
  const mkTask = (
    projectId: string, title: string, description: string, assignee: string | null,
    status: string, priority: string, due: number | null, est: number | null,
    actual: number | null, created: number, completedOffset: number | null = null
  ) => {
    const id = newId();
    insert("tasks", {
      id, workspace_id: ws1, project_id: projectId, title, description,
      assignee_id: assignee, created_by: sara, status, priority,
      start_date: day(created), due_date: due === null ? null : day(due),
      estimated_hours: est, actual_hours: actual, position: pos++,
      completed_at: completedOffset === null ? null : ts(completedOffset),
      created_at: ts(created), updated_at: ts(completedOffset ?? created + 2),
    });
    insert("activity_logs", {
      id: newId(), workspace_id: ws1, project_id: projectId, actor_id: sara,
      action: "task.created", entity_type: "task", entity_id: id,
      entity_label: title, metadata: "{}", created_at: ts(created),
    });
    if (assignee) {
      insert("activity_logs", {
        id: newId(), workspace_id: ws1, project_id: projectId, actor_id: sara,
        action: "task.assigned", entity_type: "task", entity_id: id,
        entity_label: title, metadata: JSON.stringify({ assignee }), created_at: ts(created + 0.01),
      });
    }
    if (completedOffset !== null) {
      insert("activity_logs", {
        id: newId(), workspace_id: ws1, project_id: projectId, actor_id: assignee ?? sara,
        action: "task.status_changed", entity_type: "task", entity_id: id,
        entity_label: title, metadata: JSON.stringify({ from: "IN_REVIEW", to: "COMPLETED" }),
        created_at: ts(completedOffset),
      });
    }
    return id;
  };

  // Website Redesign — the active project (mixed statuses, incl. overdue + due-soon)
  const t1 = mkTask(pWeb, "Design system audit", "Catalogue current components and flag inconsistencies.", hina, "COMPLETED", "HIGH", -8, 8, 9, -20, -6);
  const t2 = mkTask(pWeb, "Hero section A/B variants", "Three hero directions with copy options.", hina, "COMPLETED", "MEDIUM", -3, 6, 5, -14, -2);
  const t3 = mkTask(pWeb, "CMS content model", "Define page/blog/case-study models in the headless CMS.", bilal, "COMPLETED", "HIGH", -1, 10, 12, -16, -0.5);
  const t4 = mkTask(pWeb, "Responsive navigation component", "Sticky header with mobile drawer, focus states.", bilal, "IN_REVIEW", "HIGH", 1, 6, 4, -10);
  const t5 = mkTask(pWeb, "Pricing page copy", "Rewrite pricing tiers with clearer value props.", hina, "IN_PROGRESS", "MEDIUM", 2, 4, null, -7);
  const t6 = mkTask(pWeb, "Image optimization pipeline", "Next/Image + AVIF conversion, LCP budget < 2s.", usman, "IN_PROGRESS", "URGENT", -2, 8, 3, -12); // overdue
  const t7 = mkTask(pWeb, "Contact form + validation", "Accessible form with server-side zod validation.", bilal, "TODO", "MEDIUM", 5, 5, null, -9);
  const t8 = mkTask(pWeb, "Analytics events", "Define funnel events and wire them up.", usman, "TODO", "LOW", 9, 3, null, -5);
  const t9 = mkTask(pWeb, "Accessibility pass (WCAG AA)", "Keyboard nav, contrast, aria labels across pages.", hina, "BACKLOG", "MEDIUM", 12, 12, null, -4);
  const t10 = mkTask(pWeb, "Footer + legal pages", "Terms, privacy, and sitemap footer.", null, "BACKLOG", "LOW", null, 3, null, -4);

  // Mobile App MVP — planning
  mkTask(pMobile, "Offline sync architecture", "Conflict resolution strategy for offline mutations.", usman, "IN_PROGRESS", "URGENT", 4, 16, 6, -6);
  mkTask(pMobile, "Push notification setup", "APNs + FCM provisioning and deep links.", bilal, "BACKLOG", "HIGH", 20, 8, null, -5);
  mkTask(pMobile, "Onboarding flow screens", "Five onboarding screens with illustrations.", hina, "BACKLOG", "MEDIUM", 24, 10, null, -5);
  mkTask(pMobile, "CI pipeline (EAS builds)", "GitHub Actions → EAS build + preview distribution.", abdullah, "TODO", "HIGH", 11, 6, null, -3);

  // API v2 — on hold
  mkTask(pApi, "Cursor pagination helpers", "Shared cursor encode/decode for all list endpoints.", hina, "IN_REVIEW", "HIGH", -5, 6, 7, -30); // late-ish review
  mkTask(pApi, "Rate limiting middleware", "Token-bucket limiter with per-key quotas.", usman, "TODO", "MEDIUM", 18, 8, null, -28);
  mkTask(pApi, "v2 OpenAPI spec draft", "Draft the v2 spec and review breaking changes.", abdullah, "BACKLOG", "MEDIUM", null, 10, null, -26);

  // Q4 Marketing — completed
  mkTask(pQ4, "Launch landing page", "Single-page launch site with waitlist form.", hina, "COMPLETED", "HIGH", -30, 10, 9, -66, -28);
  mkTask(pQ4, "Waitlist email sequence", "Three-email onboarding drip.", bilal, "COMPLETED", "MEDIUM", -27, 5, 5, -64, -26);
  mkTask(pQ4, "Campaign UTM tracking", "UTM convention + dashboard links.", hina, "COMPLETED", "LOW", -26, 3, 2, -60, -25);

  // ── Comments ───────────────────────────────────────────────────────
  const mkComment = (taskId: string, author: string, body: string, offset: number) => {
    insert("task_comments", {
      id: newId(), task_id: taskId, author_id: author, body,
      created_at: ts(offset), updated_at: ts(offset),
    });
    const t = db.prepare(`SELECT title FROM tasks WHERE id = ?`).get(taskId) as { title: string };
    insert("activity_logs", {
      id: newId(), workspace_id: ws1, project_id: pWeb, actor_id: author,
      action: "task.commented", entity_type: "task", entity_id: taskId,
      entity_label: t.title, metadata: "{}", created_at: ts(offset),
    });
  };
  mkComment(t4, sara, "Looks great — one nit: the drawer needs focus trapping. Otherwise approve.", -1);
  mkComment(t4, bilal, "Good catch, adding a focus trap now.", -0.8);
  mkComment(t6, sara, "This is blocking the launch checklist — can we get it over the line today?", -0.5);
  mkComment(t6, usman, "AVIF conversion is done, fighting with the LCP budget on the hero now.", -0.3);
  mkComment(t5, hina, "Draft copy is in the doc, linking it once pricing signs off.", -1.5);

  // ── Peer feedback ──────────────────────────────────────────────────
  const mkFeedback = (from: string, to: string, dimension: string, rating: number, comment: string, offset: number) => {
    insert("peer_feedback", {
      id: newId(), workspace_id: ws1, task_id: null, from_user_id: from, to_user_id: to,
      dimension, rating, comment, created_at: ts(offset),
    });
  };
  mkFeedback(sara, bilal, "QUALITY", 5, "The CMS model was thorough and well-documented.", -5);
  mkFeedback(sara, bilal, "RELIABILITY", 4, "", -5);
  mkFeedback(hina, bilal, "COLLABORATION", 5, "Pairing on the nav component was smooth.", -4);
  mkFeedback(sara, hina, "QUALITY", 5, "Design audit became the team's reference doc.", -6);
  mkFeedback(sara, hina, "COMMUNICATION", 4, "", -6);
  mkFeedback(bilal, hina, "RELIABILITY", 5, "", -4);
  mkFeedback(sara, usman, "RELIABILITY", 3, "Strong work, deadlines slipped on the image pipeline.", -3);
  mkFeedback(bilal, usman, "COLLABORATION", 4, "", -3);
  mkFeedback(abdullah, sara, "COMMUNICATION", 5, "Clear specs and fast reviews — keep it up.", -7);
  mkFeedback(usman, sara, "QUALITY", 4, "", -7);

  // ── A pending invitation for realism ───────────────────────────────
  insert("invitations", {
    id: newId(), workspace_id: ws1, email: "newcomer@taskbridge.dev", role: "MEMBER",
    token_hash: newId(), status: "PENDING", invited_by: abdullah,
    expires_at: ts(5), accepted_at: null, created_at: ts(-1),
  });

  // ── Workspace 2: light data ────────────────────────────────────────
  const pCs = newId();
  insert("projects", {
    id: pCs, workspace_id: ws2, name: "TaskBridge Development",
    description: "Build and defend the TaskBridge capstone project.",
    status: "ACTIVE", priority: "HIGH", start_date: day(-30), end_date: day(60),
    owner_id: usman, created_by: usman, created_at: ts(-30), updated_at: ts(-2),
  });
  insert("project_members", { id: newId(), project_id: pCs, user_id: usman, role: "MANAGER", created_at: ts(-30) });
  insert("project_members", { id: newId(), project_id: pCs, user_id: abdullah, role: "MEMBER", created_at: ts(-29) });
  const csTasks: Array<[string, string, string, string, number | null, number | null, number | null, number | null]> = [
    ["Requirements document", "SRS with functional and non-functional requirements.", abdullah, "COMPLETED", -20, 12, 14, -22],
    ["System design presentation", "Architecture slides for the mid-term defense.", abdullah, "IN_PROGRESS", 6, 8, 3, null],
    ["Testing plan", "Unit + integration test strategy for the capstone.", usman, "TODO", 14, 6, null, null],
  ];
  for (const [title, desc, assignee, status, due, est, actual, completedOffset] of csTasks) {
    insert("tasks", {
      id: newId(), workspace_id: ws2, project_id: pCs, title, description: desc,
      assignee_id: assignee, created_by: usman, status, priority: "HIGH",
      start_date: day(-25), due_date: day(due ?? 0), estimated_hours: est,
      actual_hours: actual, position: pos++, completed_at: completedOffset === null ? null : ts(completedOffset),
      created_at: ts(-25), updated_at: ts(completedOffset ?? -5),
    });
  }

  const counts = (table: string) =>
    (db.prepare(`SELECT COUNT(*) c FROM ${table}`).get() as { c: number }).c;
  console.log("Seed complete:");
  for (const t of ["users", "workspaces", "workspace_members", "projects", "project_members", "tasks", "task_comments", "peer_feedback", "activity_logs", "invitations"]) {
    console.log(`  ${t.padEnd(20)} ${counts(t)}`);
  }
  console.log(`\nDemo login: abdullah@taskbridge.dev / Password123 (OWNER)`);
  db.close();
}

run();
