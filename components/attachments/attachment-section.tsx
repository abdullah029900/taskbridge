"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Download,
  FileArchive,
  FileImage,
  FileText,
  FileVideo,
  File as FileIcon,
  Paperclip,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtBytes, relativeTime } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

/**
 * Attachment section rendered inside the task detail page.
 * Talks to the REST endpoints in app/api/attachments. Addressed by row id —
 * storage keys never reach the client.
 */

export interface AttachmentMeta {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  uploaded_by_name: string;
}

function mimeIcon(mime: string): LucideIcon {
  if (mime.startsWith("image/")) return FileImage;
  if (mime.startsWith("video/")) return FileVideo;
  if (mime.includes("zip") || mime.includes("compressed")) return FileArchive;
  if (mime.startsWith("text/") || mime.includes("pdf") || mime.includes("word")) return FileText;
  return FileIcon;
}

export function AttachmentSection({
  taskId,
  canUpload,
  canDelete,
  initial,
}: {
  taskId: string;
  canUpload: boolean;
  canDelete: boolean;
  initial: AttachmentMeta[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.set("taskId", taskId);
      form.set("file", file);
      const res = await fetch("/api/attachments", { method: "POST", body: form });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error ?? "Upload failed");
      } else {
        toast.success("File uploaded");
        router.refresh();
      }
    } catch {
      toast.error("Upload failed — check your connection");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        toast.error(json.error ?? "Delete failed");
      } else {
        toast.success("File deleted");
        router.refresh();
      }
    } catch {
      toast.error("Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Paperclip className="h-4 w-4 text-slate-400" />
          Attachments
          <span className="rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-semibold text-secondary">
            {initial.length}
          </span>
        </h3>
        {canUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? "Uploading…" : "Upload file"}
            </Button>
          </>
        )}
      </div>

      {initial.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-border-subtle px-3 py-4 text-center text-xs text-slate-400">
          {canUpload
            ? "No attachments yet — upload project documents or completed work."
            : "No attachments."}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border-subtle rounded-lg border border-border-subtle">
          {initial.map((a) => {
            const Icon = mimeIcon(a.mime_type);
            return (
              <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container">
                  <Icon className="h-4 w-4 text-secondary" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{a.file_name}</p>
                  <p className="text-xs text-slate-400">
                    {fmtBytes(a.size_bytes)} · {a.uploaded_by_name} · {relativeTime(a.created_at)}
                  </p>
                </div>
                <a
                  href={`/api/attachments/${a.id}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-surface-container hover:text-slate-700"
                  title={`Download ${a.file_name}`}
                  aria-label={`Download ${a.file_name}`}
                >
                  <Download className="h-4 w-4" />
                </a>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => void remove(a.id)}
                    disabled={deletingId === a.id}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-error-container hover:text-error disabled:opacity-50"
                    title="Delete attachment"
                    aria-label={`Delete ${a.file_name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
