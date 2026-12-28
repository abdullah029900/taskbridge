/**
 * File permissions: storage guardrails + the attachment REST routes
 * (upload validation, authorization, authorized download, isolation).
 */
import { describe, it, expect, beforeAll } from "vitest";
import fs from "node:fs";
import {
  initTestDb, createUser, createWorkspace, addMember, createProjectRecord, createTaskRecord,
  loginAs, q1,
} from "./helpers";
import { putFile, readFile, deleteFile, ALLOWED_MIME } from "@/server/storage";
import { POST as uploadAttachment } from "@/app/api/attachments/route";
import { GET as downloadAttachment, DELETE as deleteAttachment } from "@/app/api/attachments/[id]/route";
import { getDb } from "@/server/db";

process.env.STORAGE_LOCAL_PATH = fs.mkdtempSync("/tmp/tb-uploads-");

beforeAll(() => initTestDb());

function world() {
  const owner = createUser("owner@files.dev", "File Owner");
  const member = createUser("member@files.dev", "File Member");
  const viewer = createUser("viewer@files.dev", "File Viewer");
  const outsider = createUser("outsider@files.dev", "File Outsider");
  const ws = createWorkspace("File Workspace", owner.id, "FILES99");
  addMember(ws.id, owner.id, "OWNER");
  addMember(ws.id, member.id, "MEMBER");
  addMember(ws.id, viewer.id, "VIEWER");
  const projectId = createProjectRecord(ws.id, "File Project", owner.id);
  const taskId = createTaskRecord(ws.id, projectId, "Task with files", owner.id, { assigneeId: member.id });
  return { owner, member, viewer, outsider, ws, projectId, taskId };
}

function fileBody(name: string, type: string, content = "hello taskbridge") {
  return new File([new TextEncoder().encode(content)], name, { type });
}

async function postUpload(taskId: string, file: File) {
  const form = new FormData();
  form.set("taskId", taskId);
  form.set("file", file);
  return uploadAttachment(new Request("http://localhost/api/attachments", { method: "POST", body: form }));
}

describe("storage layer", () => {
  it("stores and reads back an allowed file", () => {
    const content = "%PDF-1.4 taskbridge";
    const { fileKey, sizeBytes } = putFile("report.pdf", "application/pdf", Buffer.from(content));
    expect(sizeBytes).toBe(content.length);
    expect(readFile(fileKey)?.toString()).toContain("PDF");
    expect(ALLOWED_MIME.has("application/pdf")).toBe(true);
    deleteFile(fileKey);
  });

  it("rejects disallowed mime types and oversized files", () => {
    expect(() => putFile("evil.exe", "application/x-msdownload", Buffer.from("MZ"))).toThrow(/type/i);
    expect(() => putFile("big.pdf", "application/pdf", Buffer.alloc(10 * 1024 * 1024 + 1))).toThrow(/10 MB/i);
    expect(() => putFile("empty.txt", "text/plain", Buffer.alloc(0))).toThrow(/empty/i);
  });

  it("blocks path traversal in file keys", () => {
    expect(readFile("../../etc/passwd")).toBeNull();
    expect(deleteFile("../secrets")).toBe(false);
  });
});

describe("POST /api/attachments", () => {
  it("401 when not signed in", async () => {
    const res = await postUpload("whatever", fileBody("a.txt", "text/plain"));
    expect(res.status).toBe(401);
  });

  it("member can upload; row created with opaque key; activity logged", async () => {
    const { member, taskId } = world();
    await loginAs(member.id);
    const res = await postUpload(taskId, fileBody("spec.txt", "text/plain", "the spec"));
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; data: { id: string } };
    expect(json.ok).toBe(true);
    const row = q1<{ file_name: string; size_bytes: number }>(`SELECT * FROM task_attachments WHERE id = ?`, json.data.id);
    expect(row?.file_name).toBe("spec.txt");
    expect(row?.size_bytes).toBe(8);
    expect(q1(`SELECT * FROM activity_logs WHERE action = 'file.uploaded'`)).toBeDefined();
  });

  it("viewer cannot upload (403)", async () => {
    const { viewer, taskId } = world();
    await loginAs(viewer.id);
    const res = await postUpload(taskId, fileBody("v.txt", "text/plain"));
    expect(res.status).toBe(403);
  });

  it("rejects a task from another workspace with 404 (isolation)", async () => {
    const { member } = world();
    const stranger = createUser("stranger2@files.dev", "Stranger 2");
    const ws2 = createWorkspace("Other Workspace", stranger.id, "OTHER11");
    addMember(ws2.id, stranger.id, "OWNER");
    const proj2 = createProjectRecord(ws2.id, "Other Project", stranger.id);
    const task2 = createTaskRecord(ws2.id, proj2, "Foreign task", stranger.id);

    await loginAs(member.id); // member of WS1, not WS2
    const res = await postUpload(task2, fileBody("cross.txt", "text/plain"));
    expect(res.status).toBe(404);
  });

  it("rejects bad mime through the route (400)", async () => {
    const { member, taskId } = world();
    await loginAs(member.id);
    const res = await postUpload(taskId, fileBody("run.exe", "application/x-msdownload"));
    expect(res.status).toBe(400);
  });
});

describe("GET/DELETE /api/attachments/[id]", () => {
  async function uploadAs(userId: string, taskId: string, name = "download-me.txt") {
    await loginAs(userId);
    const res = await postUpload(taskId, fileBody(name, "text/plain", "secret content"));
    const json = (await res.json()) as { data: { id: string } };
    return json.data.id;
  }

  it("member of the workspace can download the exact bytes", async () => {
    const { owner, member, taskId } = world();
    const id = await uploadAs(member.id, taskId);
    await loginAs(owner.id); // another workspace member
    const res = await downloadAttachment(
      new Request(`http://localhost/api/attachments/${id}`),
      { params: Promise.resolve({ id }) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("download-me.txt");
    expect(await res.text()).toBe("secret content");
  });

  it("outsider (non-member) gets 404 and no bytes", async () => {
    const { member, outsider, taskId } = world();
    const id = await uploadAs(member.id, taskId, "private.txt");
    await loginAs(outsider.id);
    const res = await downloadAttachment(
      new Request(`http://localhost/api/attachments/${id}`),
      { params: Promise.resolve({ id }) }
    );
    expect(res.status).toBe(404);
    expect(await res.text()).not.toContain("secret");
  });

  it("401 when signed out", async () => {
    const { member, taskId } = world();
    const id = await uploadAs(member.id, taskId);
    const g = globalThis as unknown as { __cookieStore: Record<string, string> };
    g.__cookieStore = {};
    const res = await downloadAttachment(
      new Request(`http://localhost/api/attachments/${id}`),
      { params: Promise.resolve({ id }) }
    );
    expect(res.status).toBe(401);
  });

  it("uploader can delete their own file; viewer cannot", async () => {
    const { member, viewer, taskId } = world();
    const id = await uploadAs(member.id, taskId, "mine.txt");
    await loginAs(viewer.id);
    const denied = await deleteAttachment(
      new Request(`http://localhost/api/attachments/${id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id }) }
    );
    expect(denied.status).toBe(403);
    await loginAs(member.id);
    const ok = await deleteAttachment(
      new Request(`http://localhost/api/attachments/${id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id }) }
    );
    expect(ok.status).toBe(200);
    expect(q1(`SELECT * FROM task_attachments WHERE id = ?`, id)).toBeUndefined();
  });

  it("random ids are 404, not 500", async () => {
    const { owner } = world();
    await loginAs(owner.id);
    const res = await downloadAttachment(
      new Request("http://localhost/api/attachments/doesnotexist"),
      { params: Promise.resolve({ id: "doesnotexist" }) }
    );
    expect(res.status).toBe(404);
    expect(getDb().open).toBe(true);
  });
});
