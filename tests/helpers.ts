/**
 * Test helpers: isolated database per test file + realistic fixtures.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import { getDb } from "@/server/db";
import { hashPassword, newId } from "@/server/auth";
import { createSession } from "@/server/session";

const g = globalThis as unknown as { __cookieStore: Record<string, string> };

/** Fresh DB for this test file; sets DATABASE_PATH before first getDb() call. */
export function initTestDb(): Database.Database {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tb-test-"));
  process.env.DATABASE_PATH = path.join(dir, "test.db");
  const db = getDb();
  db.exec(fs.readFileSync(path.resolve(process.cwd(), "server/db/schema.sql"), "utf8"));
  db.pragma("user_version = 1");
  return db;
}

export interface TestUser {
  id: string;
  email: string;
  name: string;
  color: string;
}

export function createUser(
  email: string,
  name: string,
  color = "#4f46e5",
  password = "Password123"
): TestUser {
  const db = getDb();
  // Tests call fixture builders repeatedly: uniquify on collision.
  let finalEmail = email;
  let n = 1;
  while (db.prepare(`SELECT 1 FROM users WHERE email = ?`).get(finalEmail)) {
    finalEmail = email.replace("@", `+${++n}@`);
  }
  const id = newId();
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, avatar_color, email_verified, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
  ).run(id, finalEmail, name, hashPassword(password), color, new Date().toISOString(), new Date().toISOString());
  return { id, email: finalEmail, name, color };
}

export interface TestWorkspace {
  id: string;
  name: string;
  inviteCode: string;
}

export function createWorkspace(name: string, ownerId: string, inviteCode = "TESTCODE"): TestWorkspace {
  const db = getDb();
  let finalCode = inviteCode;
  let n = 1;
  while (db.prepare(`SELECT 1 FROM workspaces WHERE invite_code = ?`).get(finalCode)) {
    finalCode = `${inviteCode}${++n}`;
  }
  const id = newId();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO workspaces (id, name, slug, description, owner_id, invite_code, created_at, updated_at)
     VALUES (?, ?, ?, '', ?, ?, ?, ?)`
  ).run(id, name, `${name.toLowerCase().replace(/\s+/g, "-")}-${id.slice(0, 6)}`, ownerId, finalCode, now, now);
  return { id, name, inviteCode: finalCode };
}

export function addMember(workspaceId: string, userId: string, role: string): void {
  getDb()
    .prepare(
      `INSERT INTO workspace_members (id, workspace_id, user_id, role, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(newId(), workspaceId, userId, role, new Date().toISOString());
}

export function createProjectRecord(
  workspaceId: string,
  name: string,
  createdBy: string,
  status = "ACTIVE"
): string {
  const db = getDb();
  const id = newId();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO projects (id, workspace_id, name, description, status, priority, start_date, end_date, owner_id, created_by, created_at, updated_at)
     VALUES (?, ?, ?, 'Test project', ?, 'HIGH', NULL, NULL, ?, ?, ?, ?)`
  ).run(id, workspaceId, name, status, createdBy, createdBy, now, now);
  return id;
}

export function createTaskRecord(
  workspaceId: string,
  projectId: string,
  title: string,
  createdBy: string,
  opts: { assigneeId?: string | null; status?: string; dueDate?: string | null } = {}
): string {
  const db = getDb();
  const id = newId();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO tasks (id, workspace_id, project_id, title, description, assignee_id, created_by, status, priority, start_date, due_date, estimated_hours, actual_hours, position, completed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, '', ?, ?, ?, 'MEDIUM', NULL, ?, 4, NULL, 0, NULL, ?, ?)`
  ).run(id, workspaceId, projectId, title, opts.assigneeId ?? null, createdBy, opts.status ?? "TODO", opts.dueDate ?? null, now, now);
  return id;
}

/** Log the given user in for subsequent server-action calls in this file. */
export async function loginAs(userId: string): Promise<void> {
  g.__cookieStore = {};
  await createSession(userId);
}

export function logout(): void {
  g.__cookieStore = {};
}

export function q<T = Record<string, unknown>>(sql: string, ...args: unknown[]): T[] {
  return getDb().prepare(sql).all(...args) as T[];
}

export function q1<T = Record<string, unknown>>(sql: string, ...args: unknown[]): T | undefined {
  return getDb().prepare(sql).get(...args) as T | undefined;
}
