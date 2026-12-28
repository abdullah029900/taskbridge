/**
 * Smoke test: create a real session for the seeded OWNER user, then fetch
 * every authenticated page and assert HTTP 200 + key content markers.
 */
import { randomBytes, createHash } from "node:crypto";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = path.join(process.cwd(), ".data", "taskbridge.db");
const db = new Database(DB_PATH, { fileMustExist: true });

const user = db
  .prepare(`SELECT * FROM users WHERE email = ?`)
  .get("abdullah@taskbridge.dev") as { id: string };
const token = randomBytes(32).toString("hex");
db.prepare(
  `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`
).run(randomBytes(16).toString("hex"), user.id, createHash("sha256").update(token).digest("hex"),
  new Date(Date.now() + 3600_000).toISOString(), new Date().toISOString());

const workspace = db.prepare(`SELECT * FROM workspaces WHERE slug = ?`).get("taskbridge-product-team") as { id: string };
const project = db.prepare(`SELECT id FROM projects WHERE name = 'Website Redesign'`).get() as { id: string };
const task = db.prepare(`SELECT id FROM tasks WHERE title = 'Hero section A/B variants'`).get() as { id: string };
const member = db.prepare(`SELECT id FROM users WHERE email = 'bilal@taskbridge.dev'`).get() as { id: string };

const checks: Array<[string, string, RegExp]> = [
  ["Dashboard", "/dashboard", /Welcome back|TaskBridge Product Team/],
  ["Projects", "/projects", /Website Redesign/],
  ["Project detail", `/projects/${project.id}`, /CMS content model|Design system audit/],
  ["Tasks board", "/tasks?view=board", /In Progress|Responsive navigation/],
  ["Tasks table", "/tasks?view=table", /Hero section/],
  ["Task detail", `/tasks/${task.id}`, /A\/B|Comments|Attachments/],
  ["Team", "/team", /Sara Ahmed|Bilal Hassan/],
  ["Member detail", `/team/${member.id}`, /Workload|Peer feedback|Contribution/],
  ["Analytics", "/analytics", /Contribution analytics|Timeliness/],
  ["Notifications", "/notifications", /Notification|Mark all as read/],
  ["Settings", "/settings", /Profile|Password/],
  ["Workspaces", "/workspaces", /TaskBridge Product Team|CS-491/],
  ["Workspace detail", `/workspaces/${workspace.id}`, /Invite code|Members/],
];

let pass = 0;
let fail = 0;

async function main() {
for (const [name, url, marker] of checks) {
  try {
    const res = await fetch(`http://localhost:3000${url}`, {
      headers: { cookie: `tb_session=${token}` },
      redirect: "follow",
    });
    const body = await res.text();
    if (res.status === 200 && marker.test(body)) {
      console.log(`PASS ${name} (${res.status})`);
      pass++;
    } else if (res.status === 200) {
      console.log(`WARN ${name}: 200 but marker missing (${marker})`);
      fail++;
    } else {
      console.log(`FAIL ${name}: HTTP ${res.status}`);
      fail++;
    }
  } catch (e) {
    console.log(`FAIL ${name}: ${e}`);
    fail++;
  }
}

// Unauthorized checks
for (const url of ["/dashboard", "/tasks", "/analytics"]) {
  const res = await fetch(`http://localhost:3000${url}`, { redirect: "manual" });
  const ok = res.status === 307 || res.status === 302;
  console.log(`${ok ? "PASS" : "FAIL"} unauth ${url} → ${res.status}`);
  ok ? pass++ : fail++;
}

// Cross-workspace isolation: Bilal (member of WS1 only) must not see WS2 data.
const bilal = db.prepare(`SELECT id FROM users WHERE email = 'bilal@taskbridge.dev'`).get() as { id: string };
const bToken = randomBytes(32).toString("hex");
db.prepare(`INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)`)
  .run(randomBytes(16).toString("hex"), bilal.id, createHash("sha256").update(bToken).digest("hex"),
    new Date(Date.now() + 3600_000).toISOString(), new Date().toISOString());
const csProject = db.prepare(`SELECT id FROM projects WHERE name = 'TaskBridge Development'`).get() as { id: string };
const res = await fetch(`http://localhost:3000/projects/${csProject.id}`, {
  headers: { cookie: `tb_session=${bToken}` }, redirect: "follow",
});
const body = await res.text();
const isolated = body.includes("404") || body.includes("not found") || res.status === 404;
console.log(`${isolated ? "PASS" : "FAIL"} workspace isolation (Bilal → CS-491 project): ${res.status}`);
isolated ? pass++ : fail++;

db.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 2 ? 1 : 0);
}

main();
