/** Authorization: permission matrix, workspace guards, task-modify scopes. */
import { describe, it, expect, beforeAll } from "vitest";
import {
  initTestDb, createUser, createWorkspace, addMember, createProjectRecord, createTaskRecord,
} from "./helpers";
import { can, requireWorkspace, requirePermission, requireTask, canModifyTask, HttpError } from "@/server/authz";

beforeAll(() => initTestDb());

const setup = () => {
  const owner = createUser("owner@authz.dev", "Owner One");
  const manager = createUser("manager@authz.dev", "Manager One");
  const member = createUser("member@authz.dev", "Member One");
  const viewer = createUser("viewer@authz.dev", "Viewer One");
  const outsider = createUser("outsider@authz.dev", "Outsider");
  const ws = createWorkspace("Authz Workspace", owner.id);
  addMember(ws.id, owner.id, "OWNER");
  addMember(ws.id, manager.id, "MANAGER");
  addMember(ws.id, member.id, "MEMBER");
  addMember(ws.id, viewer.id, "VIEWER");
  return { owner, manager, member, viewer, outsider, ws };
};

describe("permission matrix", () => {
  it("only OWNER can manage workspace settings and roles", () => {
    const { owner, manager, member, viewer } = setup();
    expect(can("OWNER", "workspace.update")).toBe(true);
    expect(can("MANAGER", "workspace.update")).toBe(false);
    expect(can("MEMBER", "workspace.update")).toBe(false);
    expect(can("VIEWER", "workspace.update")).toBe(false);
    expect(can("OWNER", "member.role.update")).toBe(true);
    expect(can("MANAGER", "member.role.update")).toBe(false);
    expect(owner.id).toBeTruthy();
    expect(member.id).toBeTruthy();
    expect(viewer.id).toBeTruthy();
  });

  it("MANAGER can create projects/tasks; MEMBER cannot; VIEWER is read-only", () => {
    expect(can("MANAGER", "project.create")).toBe(true);
    expect(can("MEMBER", "project.create")).toBe(false);
    expect(can("VIEWER", "project.create")).toBe(false);
    expect(can("MANAGER", "task.create")).toBe(true);
    expect(can("MEMBER", "task.create")).toBe(false);
    expect(can("MEMBER", "task.update.assigned")).toBe(true);
    expect(can("VIEWER", "task.update.assigned")).toBe(false);
    expect(can("MEMBER", "comment.create")).toBe(true);
    expect(can("VIEWER", "comment.create")).toBe(false);
  });

  it("analytics and activity are OWNER/MANAGER only", () => {
    expect(can("OWNER", "analytics.view")).toBe(true);
    expect(can("MANAGER", "analytics.view")).toBe(true);
    expect(can("MEMBER", "analytics.view")).toBe(false);
    expect(can("VIEWER", "activity.view")).toBe(false);
  });
});

describe("requireWorkspace", () => {
  it("returns context for a member", () => {
    const { manager, ws } = setup();
    const ctx = requireWorkspace(ws.id, manager.id);
    expect(ctx.role).toBe("MANAGER");
    expect(ctx.workspace.name).toBe("Authz Workspace");
  });

  it("hides existence from non-members (404, not 403)", () => {
    const { outsider, ws } = setup();
    expect(() => requireWorkspace(ws.id, outsider.id)).toThrowError(HttpError);
    try {
      requireWorkspace(ws.id, outsider.id);
    } catch (e) {
      expect((e as HttpError).status).toBe(404);
    }
  });

  it("enforces minimum role", () => {
    const { member, ws } = setup();
    expect(() => requireWorkspace(ws.id, member.id, "MANAGER")).toThrowError(/permission/i);
    expect(requireWorkspace(ws.id, member.id, "MEMBER").role).toBe("MEMBER");
  });

  it("404s for unknown workspace ids", () => {
    const { owner } = setup();
    expect(() => requireWorkspace("nonexistent", owner.id)).toThrowError(HttpError);
  });
});

describe("requirePermission", () => {
  it("allows OWNER to delete workspace, denies MEMBER", () => {
    const { owner, member, ws } = setup();
    expect(() => requirePermission(ws.id, member.id, "workspace.delete")).toThrowError(/permission/i);
    expect(requirePermission(ws.id, owner.id, "workspace.delete").role).toBe("OWNER");
  });
});

describe("canModifyTask", () => {
  it("gives MANAGER scope 'any'", () => {
    const { manager, ws } = setup();
    const projectId = createProjectRecord(ws.id, "P1", manager.id);
    const taskId = createTaskRecord(ws.id, projectId, "Task A", manager.id);
    const ctx = requireTask(taskId, manager.id);
    expect(canModifyTask(ctx, manager.id)).toEqual({ allowed: true, scope: "any" });
  });

  it("gives the assignee MEMBER scope 'assigned'", () => {
    const { manager, member, ws } = setup();
    const projectId = createProjectRecord(ws.id, "P2", manager.id);
    const taskId = createTaskRecord(ws.id, projectId, "Task B", manager.id, { assigneeId: member.id });
    const ctx = requireTask(taskId, member.id);
    expect(canModifyTask(ctx, member.id)).toEqual({ allowed: true, scope: "assigned" });
  });

  it("denies a MEMBER who is not the assignee", () => {
    const { manager, member, viewer, ws } = setup();
    const projectId = createProjectRecord(ws.id, "P3", manager.id);
    const taskId = createTaskRecord(ws.id, projectId, "Task C", manager.id, { assigneeId: manager.id });
    const ctx = requireTask(taskId, member.id);
    expect(canModifyTask(ctx, member.id).allowed).toBe(false);
    const ctxV = requireTask(taskId, viewer.id);
    expect(canModifyTask(ctxV, viewer.id).allowed).toBe(false);
  });

  it("denies non-members entirely (requireTask 404)", () => {
    const { manager, outsider, ws } = setup();
    const projectId = createProjectRecord(ws.id, "P4", manager.id);
    const taskId = createTaskRecord(ws.id, projectId, "Task D", manager.id);
    expect(() => requireTask(taskId, outsider.id)).toThrowError(HttpError);
  });
});
