"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { toast } from "sonner";

/**
 * Dev-mode link surfacing. No mailer is configured in this build, so flows
 * that would normally send an email (verification, password reset,
 * invitations) return their link to the acting user instead. This box makes
 * the link visible and copyable.
 */
export function DevLinkBox({
  url,
  label,
}: {
  url: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link. Select it manually instead.");
    }
  }

  return (
    <div className="rounded-lg border border-warning/40 bg-warning-container p-3.5 text-sm">
      <p className="font-medium text-on-warning-container">Dev mode: email delivery not configured</p>
      <p className="mt-1 text-on-warning-container">
        {label ? `${label} is available at:` : "Use this link:"}
      </p>
      <div className="mt-2 flex items-start gap-2">
        <a
          href={url}
          className="min-w-0 flex-1 break-all rounded-md bg-surface px-2.5 py-1.5 font-medium text-on-warning-container underline underline-offset-2"
        >
          {url}
        </a>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy link"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-warning/40 bg-surface text-on-warning-container transition-colors hover:bg-warning-container/80"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
