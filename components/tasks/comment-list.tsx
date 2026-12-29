import { Avatar } from "@/components/ui/avatar";
import { relativeTime } from "@/lib/utils";

export interface CommentRow {
  id: string;
  body: string;
  created_at: string;
  author_name: string;
  author_color: string;
}

/** Server-rendered comment rows (task detail page). */
export function CommentList({ comments }: { comments: CommentRow[] }) {
  if (comments.length === 0) {
    return (
      <p className="px-5 py-6 text-center text-[13px] text-slate-400">
        No comments yet. Start the conversation.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border-subtle">
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3 px-5 py-3">
          <Avatar name={c.author_name} color={c.author_color} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-slate-900">
                {c.author_name}
              </span>
              <span className="shrink-0 text-[12px] text-slate-400">
                {relativeTime(c.created_at)}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-secondary">
              {c.body}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
