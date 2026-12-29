"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { addComment } from "@/app/(app)/tasks/actions";

/**
 * Comment composer for the task detail page. Rendered only for roles with
 * the comment.create permission (server action re-checks).
 */
export function CommentForm({
  taskId,
  canComment,
}: {
  taskId: string;
  canComment: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, startTransition] = useTransition();

  if (!canComment) return null;

  const submit = () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    startTransition(async () => {
      const res = await addComment({ taskId, body: trimmed });
      if (res.ok) {
        setBody("");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <form
      className="border-t border-border-subtle px-5 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write a comment…"
        aria-label="Write a comment"
        maxLength={2000}
        className="min-h-[72px]"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="mt-2.5 flex items-center justify-between">
        <p className="text-[11px] text-slate-400">
          {body.length > 0 ? `${body.length}/2000` : "Ctrl+Enter to send"}
        </p>
        <Button type="submit" size="sm" disabled={pending || body.trim().length === 0}>
          <Send className="h-3.5 w-3.5" />
          {pending ? "Sending…" : "Comment"}
        </Button>
      </div>
    </form>
  );
}
