/**
 * Project creation, task assignment and status updates via the REAL server
 * actions (with mocked Next runtime), including permission failures and
 * side effects: notifications, activity logs, completed_at.
 */
import { describe, it, expect, beforeAll } from "vitest";
import {
  initTestDb, createUser, createWorkspace, addMember, loginAs, q1, q,
} from "./helpers";
import { createProject, archiveProject } from "@/app/(app)/projects/actions";
import { createTask, updateTask, moveTask, deleteTask, addComment } from "@/app/(app)/tasks/actions";

beforeAll(() => initTestDb());

function team() {
  const owner = createUser("owner@tasks.dev", "Amna Owner");
  const manager = createUser("manager@tasks.dev", "Bilal Manager");
  const member = createUser("member@tasks.dev", "Chen Member");
  const viewer = createUser("viewer@tasks.dev", "Dana Viewer");
  const ws = createWorkspace("Build Team", owner.id, "BLD1234");
  addMember(ws.id, owner.id, "OWNER");
  addMember(ws.id, manager.id, "MANAGER");
  addMember(ws.id, member.id, "MEMBER");
  addMember(ws.id, viewer.id, "VIEWER");
  return { owner, manager, member, viewer, ws };
}

describe("project creation", () => {
  it("MANAGER creates a project with members and gets an activity log", async () => {
    const { manager, member, ws } = team();
    await loginAs(manager.id);
    const res = await createProject({
      workspaceId: ws.id, name: "Website Redesign", description: "New marketing site",
      priority: "HIGH", status: "ACTIVE", startDate: "2026-01-05", endDate: "2026-03-01",
      memberIds: [member.id], managerIds: [],
    });
    expect(res.ok).toBe(true);
    const proj = q1<{ id: string; name: string }>(`SELECT * FROM projects WHERE name = 'Website Redesign'`);
    expect(proj?.name).toBe("Website Redesign");
    const log = q1<{ action: string }>(
      `SELECT * FROM activity_logs WHERE action = 'project.created' AND entity_id = ?`, proj!.id
    );
    expect(log?.action).toBe("project.created");
    const pm = q1<{ c: number }>(
      `SELECT COUNT(*) c FROM project_members WHERE project_id = ? AND user_id = ?`, proj!.id, member.id
    );
    expect(pm?.c).toBe(1);
  });

  it("MEMBER and VIEWER cannot create projects", async () => {
    const { member, viewer, ws } = team();
    await loginAs(member.id);
    expect((await createProject({ workspaceId: ws.id, name: "Sneaky", description: "", priority: "LOW", status: "PLANNING", memberIds: [], managerIds: [] })).ok).toBe(false);
    await loginAs(viewer.id);
    expect((await createProject({ workspaceId: ws.id, name: "Sneaky 2", description: "", priority: "LOW", status: "PLANNING", memberIds: [], managerIds: [] })).ok).toBe(false);
    expect(q1(`SELECT * FROM projects WHERE name LIKE 'Sneaky%'`)).toBeUndefined();
  });

  it("rejects invalid input (short name, bad dates)", async () => {
    const { manager, ws } = team();
    await loginAs(manager.id);
    const res = await createProject({ workspaceId: ws.id, name: "A", description: "", priority: "LOW", status: "PLANNING", memberIds: [], managerIds: [] });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.length).toBeGreaterThan(0);
  });

  it("archive requires MANAGER+", async () => {
    const { manager, member, ws } = team();
    await loginAs(manager.id);
    const created = await createProject({ workspaceId: ws.id, name: "Temp Project", description: "", priority: "MEDIUM", status: "ACTIVE", memberIds: [], managerIds: [] });
    expect(created.ok).toBe(true);
    const id = (created as { data: { projectId: string } }).data.projectId;
    await loginAs(member.id);
    expect((await archiveProject(id)).ok).toBe(false);
    await loginAs(manager.id);
    expect((await archiveProject(id)).ok).toBe(true);
    expect(q1<{ status: string }>(`SELECT status FROM projects WHERE id = ?`, id)?.status).toBe("ARCHIVED");
  });
});

describe("task assignment", () => {
  it("MANAGER assigns a task: assignee notified, activity logged", async () => {
    const { manager, member, ws } = team();
    await loginAs(manager.id);
    const proj = await createProject({ workspaceId: ws.id, name: "Assign Project", description: "", priority: "MEDIUM", status: "ACTIVE", memberIds: [], managerIds: [] });
    const projectId = (proj as { data: { projectId: string } }).data.projectId;

    const res = await createTask({
      projectId, title: "Implement login form", description: "Email + password",
      assigneeId: member.id, priority: "HIGH", status: "TODO",
      startDate: "2026-02-01", dueDate: "2026-02-10", estimatedHours: 6,
    });
    expect(res.ok).toBe(true);
    const taskId = (res as { data: { taskId: string } }).data.taskId;

    const notif = q1<{ type: string; user_id: string }>(
      `SELECT * FROM notifications WHERE user_id = ? AND type = 'TASK_ASSIGNED'`, member.id
    );
    expect(notif?.user_id).toBe(member.id);

    const assignedLog = q1<{ action: string }>(
      `SELECT * FROM activity_logs WHERE action = 'task.assigned' AND entity_id = ?`, taskId
    );
    expect(assignedLog?.action).toBe("task.assigned");
  });

  it("cannot assign a non-member or a VIEWER", async () => {
    const { manager, viewer, ws } = team();
    const stranger = createUser("stranger@nowhere.dev", "Stranger");
    await loginAs(manager.id);
    const proj = await createProject({ workspaceId: ws.id, name: "Assign Guards", description: "", priority: "MEDIUM", status: "ACTIVE", memberIds: [], managerIds: [] });
    const projectId = (proj as { data: { projectId: string } }).data.projectId;

    const r1 = await createTask({ projectId, title: "Bad assign 1", description: "", assigneeId: stranger.id, priority: "LOW", status: "TODO" });
    expect(r1.ok).toBe(false);
    const r2 = await createTask({ projectId, title: "Bad assign 2", description: "", assigneeId: viewer.id, priority: "LOW", status: "TODO" });
    expect(r2.ok).toBe(false);
    expect(q1(`SELECT * FROM tasks WHERE title LIKE 'Bad assign%'`)).toBeUndefined();
  });
});

describe("task status updates", () => {
  async function taskFor(title: string) {
    const { manager, member, viewer, ws } = team();
    await loginAs(manager.id);
    const proj = await createProject({ workspaceId: ws.id, name: `Status ${title}`, description: "", priority: "MEDIUM", status: "ACTIVE", memberIds: [member.id], managerIds: [] });
    const projectId = (proj as { data: { projectId: string } }).data.projectId;
    const t = await createTask({ projectId, title, description: "", assigneeId: member.id, priority: "MEDIUM", status: "IN_PROGRESS" });
    return { taskId: (t as { data: { taskId: string } }).data.taskId, manager, member, viewer, projectId };
  }

  it("completing a task sets completed_at and notifies the creator", async () => {
    const { taskId, manager, member } = await taskFor("Status Flow");
    await loginAs(member.id); // the assignee completes the work…
    const res = await updateTask({ taskId, status: "COMPLETED" });
    expect(res.ok).toBe(true);
    const row = q1<{ status: string; completed_at: string | null }>(`SELECT status, completed_at FROM tasks WHERE id = ?`, taskId);
    expect(row?.status).toBe("COMPLETED");
    expect(row?.completed_at).not.toBeNull();
    const notif = q1<{ type: string }>(
      `SELECT * FROM notifications WHERE user_id = ? AND type = 'TASK_STATUS_CHANGED'`, manager.id
    );
    expect(notif).toBeDefined(); // …and the creator (manager) is notified
  });

  it("moving back to TODO clears completed_at", async () => {
    const { taskId, manager } = await taskFor("Reopen Flow");
    await loginAs(manager.id);
    await updateTask({ taskId, status: "COMPLETED" });
    await updateTask({ taskId, status: "TODO" });
    const row = q1<{ completed_at: string | null }>(`SELECT completed_at FROM tasks WHERE id = ?`, taskId);
    expect(row?.completed_at).toBeNull();
  });

  it("assignee MEMBER may update own status + actual hours but NOT title/assignee", async () => {
    const { taskId, member } = await taskFor("Scope Flow");
    await loginAs(member.id);
    expect((await updateTask({ taskId, status: "IN_REVIEW", actualHours: 3.5 })).ok).toBe(true);
    const denied = await updateTask({ taskId, title: "Renamed by member" });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.error).toMatch(/status and actual hours|permission|not allowed/i);
    const denied2 = await updateTask({ taskId, priority: "URGENT" });
    expect(denied2.ok).toBe(false);
  });

  it("VIEWER cannot change anything", async () => {
    const { taskId, viewer } = await taskFor("Viewer Flow");
    await loginAs(viewer.id);
    expect((await updateTask({ taskId, status: "COMPLETED" })).ok).toBe(false);
  });

  it("kanban moveTask by assignee works and logs status change", async () => {
    const { taskId, member } = await taskFor("Kanban Flow");
    await loginAs(member.id);
    const res = await moveTask({ taskId, status: "IN_REVIEW", beforeTaskId: null });
    expect(res.ok).toBe(true);
    const log = q1<{ action: string }>(
      `SELECT * FROM activity_logs WHERE action = 'task.status_changed' AND entity_id = ?`, taskId
    );
    expect(log?.action).toBe("task.status_changed");
  });
});

describe("comments and deletion", () => {
  it("comment notifies assignee and creator (except actor) and is logged", async () => {
    const { manager, member, ws } = team();
    await loginAs(manager.id);
    const proj = await createProject({ workspaceId: ws.id, name: "Comment Project", description: "", priority: "MEDIUM", status: "ACTIVE", memberIds: [], managerIds: [] });
    const projectId = (proj as { data: { projectId: string } }).data.projectId;
    const t = await createTask({ projectId, title: "Comment target", description: "", assigneeId: member.id, priority: "LOW", status: "TODO" });
    const taskId = (t as { data: { taskId: string } }).data.taskId;

    const res = await addComment({ taskId, body: "Please start on this today." });
    expect(res.ok).toBe(true);
    const notif = q<{ user_id: string; type: string }>(
      `SELECT user_id, type FROM notifications WHERE type = 'TASK_COMMENTED' AND user_id = ?`, member.id
    );
    expect(notif.length).toBeGreaterThan(0);
    const selfNotif = q(`SELECT * FROM notifications WHERE type = 'TASK_COMMENTED' AND user_id = ?`, manager.id);
    expect(selfNotif.length).toBe(0); // actor is not notified
  });

  it("VIEWER cannot comment; deletion removes comments (cascade) and logs", async () => {
    const { manager, member, viewer, ws } = team();
    await loginAs(manager.id);
    const proj = await createProject({ workspaceId: ws.id, name: "Delete Project", description: "", priority: "MEDIUM", status: "ACTIVE", memberIds: [], managerIds: [] });
    const projectId = (proj as { data: { projectId: string } }).data.projectId;
    const t = await createTask({ projectId, title: "Doomed task", description: "", assigneeId: member.id, priority: "LOW", status: "TODO" });
    const taskId = (t as { data: { taskId: string } }).data.taskId;
    await addComment({ taskId, body: "first comment" });

    await loginAs(viewer.id);
    expect((await addComment({ taskId, body: "viewer spam" })).ok).toBe(false);

    await loginAs(manager.id);
    const res = await deleteTask({ taskId });
    expect(res.ok).toBe(true);
    expect(q1(`SELECT * FROM tasks WHERE id = ?`, taskId)).toBeUndefined();
    expect(q1(`SELECT * FROM task_comments WHERE task_id = ?`, taskId)).toBeUndefined();
    expect(q1(`SELECT * FROM activity_logs WHERE action = 'task.deleted' AND entity_id = ?`, taskId)).toBeDefined();
  });
});
