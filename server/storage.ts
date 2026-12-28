import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Storage abstraction. Local development stores files on disk under
 * STORAGE_LOCAL_PATH (default .data/uploads) with random opaque keys —
 * never trust a client-provided path.
 *
 * The production driver targets Amazon S3 (Amplify Storage / Amazon S3):
 * `putObject` becomes a PutObject with server-side encryption and private
 * ACL, `readFile` becomes a short-lived presigned GET issued only after the
 * same authorization checks performed in app/api/attachments/[id]/route.ts.
 * See docs/security.md ("Storage security") and docs/deployment.md.
 */

const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_MIME = new Set([
  "application/pdf",
  "application/zip",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.microsoft.powerpoint",
  "application/vnd.ms-excel",
  "text/plain",
  "text/markdown",
  "text/csv",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "video/mp4",
]);

export function storageRoot(): string {
  const configured = process.env.STORAGE_LOCAL_PATH;
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), ".data", "uploads");
}

export interface StoredFile {
  fileKey: string;
  sizeBytes: number;
}

export function putFile(fileName: string, mimeType: string, data: Buffer): StoredFile {
  if (data.byteLength === 0) throw new Error("Empty files are not allowed");
  if (data.byteLength > MAX_SIZE_BYTES) throw new Error("File exceeds the 10 MB limit");
  if (!ALLOWED_MIME.has(mimeType)) {
    throw new Error("This file type is not allowed");
  }
  const ext = path.extname(fileName).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10);
  const fileKey = `${randomUUID()}${ext}`;
  const root = storageRoot();
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, fileKey), data);
  return { fileKey, sizeBytes: data.byteLength };
}

export function readFile(fileKey: string): Buffer | null {
  if (!/^[a-f0-9-]{36}(\.[a-zA-Z0-9]{1,10})?$/.test(fileKey)) return null;
  const filePath = path.join(storageRoot(), fileKey);
  if (!filePath.startsWith(storageRoot())) return null;
  try {
    return fs.readFileSync(filePath);
  } catch {
    return null;
  }
}

export function deleteFile(fileKey: string): boolean {
  if (!/^[a-f0-9-]{36}(\.[a-zA-Z0-9]{1,10})?$/.test(fileKey)) return false;
  try {
    fs.unlinkSync(path.join(storageRoot(), fileKey));
    return true;
  } catch {
    return false;
  }
}
