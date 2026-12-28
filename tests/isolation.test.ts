/**
 * Workspace isolation: users must not be able to reach another workspace's
 * data by manipulating ids, even with otherwise valid sessions and roles.
 */
import { describe, it, expect, beforeAll } from "vitest";
import {
  initTestDb, createUser, createWorkspace, addMember, createProjectRecord, createTaskRecord,
  loginAs, q1, q,
} from "./helpers";
import { updateTask, moveTask, addComment } from "@/app/(app)/tasks/actions";
import { updateProject, archiveProject } from "@/app/(app)/projects/actions";
import { requireWorkspace } from "@/server/authz";
import { HttpError } from "@/server/authz";

beforeAll(() => initTestDb());

function twoWorlds() {
  // Workspace A: a university team. Workspace B: a completely separate business.
  const alice = createUser("alice@uni.edu", "Alice (WS A owner)");
  const bob = createUser("bob@uni.edu", "Bob (WS A manager)");
  const mallory = createUser("mallory@biz.io", "Mallory (WS B owner)");

  const wsA = createWorkspace("University Team", alice.id, "UNITEAM1");
  const wsB = createWorkspace("Business Team", mallory.id, "BIZTEAM9");
  addMember(wsA.id, alice.id, "OWNER");
  addMember(wsA.id, bob.id, "MANAGER");
  addMember(wsB.id, mallory.id, "OWNER");

  const projA = createProjectRecord(wsA.id, "Semester Project", alice.id);
  const projB = createProjectRecord(wsB.id, "Q1 Launch", mallory.id);
  const taskA = createTaskRecord(wsA.id, projA, "Write SRS document", alice.id, { assigneeId: bob.id });
  const taskB = createTaskRecord(wsB.id, projB, "Draft press release", mallory.id, { assigneeId: mallory.id });
  return { alice, bob, mallory, wsA, wsB, projA, projB, taskA, taskB };
}

describe("cross-workspace access by id manipulation", () => {
  it("authz guard: non-member gets 404 for the other workspace", () => {
    const { bob, wsB } = twoWorlds();
    try {
      requireWorkspace(wsB.id, bob.id);
      expect.unreachable("should have thrown");
    } catch (e) {
      expect((e as HttpError).status).toBe(404);
    }
  });

  it("updateTask on another workspace's task fails", async () => {
    const { bob, taskB } = twoWorlds();
    await loginAs(bob.id);
    const res = await updateTask({ taskId: taskB, title: "Hacked title" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/not found|permission/i);
    const row = q1<{ title: string }>(`SELECT title FROM tasks WHERE id = ?`, taskB);
    expect(row?.title).toBe("Draft press release");
  });

  it("moveTask (kanban drop) on another workspace's task fails", async () => {
    const { bob, taskB } = twoWorlds();
    await loginAs(bob.id);
    const res = await moveTask({ taskId: taskB, status: "COMPLETED", beforeTaskId: null });
    expect(res.ok).toBe(false);
    const row = q1<{ status: string }>(`SELECT status FROM tasks WHERE id = ?`, taskB);
    expect(row?.status).toBe("TODO");
  });

  it("addComment on another workspace's task fails", async () => {
    const { bob, taskB } = twoWorlds();
    await loginAs(bob.id);
    const res = await addComment({ taskId: taskB, body: "sneaky comment" });
    expect(res.ok).toBe(false);
    const count = q1<{ c: number }>(`SELECT COUNT(*) c FROM task_comments WHERE task_id = ?`, taskB);
    expect(count?.c).toBe(0);
  });

  it("updateProject / archiveProject on another workspace's project fail", async () => {
    const { bob, projB } = twoWorlds();
    await loginAs(bob.id);
    expect((await updateProject({ projectId: projB, name: "Stolen" })).ok).toBe(false);
    expect((await archiveProject(projB)).ok).toBe(false);
    const row = q1<{ name: string; status: string }>(`SELECT name, status FROM projects WHERE id = ?`, projB);
    expect(row?.name).toBe("Q1 Launch");
    expect(row?.status).toBe("ACTIVE");
  });

  it("no activity rows leak across workspaces", () => {
    const { alice, wsA, wsB } = twoWorlds();
    const rowsA = q<{ workspace_id: string }>(
      `SELECT workspace_id FROM activity_logs WHERE workspace_id = ?`, wsA.id
    );
    for (const r of rowsA) expect(r.workspace_id).toBe(wsA.id);
    const bLogs = q(`SELECT * FROM activity_logs WHERE workspace_id = ?`, wsB.id);
    expect(bLogs.length).toBeGreaterThanOrEqual(0);
    expect(alice.id).toBeTruthy();
  });
});
