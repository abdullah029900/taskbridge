"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { ActionResult } from "@/types";

/**
 * Confirmation dialog wired to a server action. `action` receives no
 * arguments — close over the ids it needs. Shows the returned error as a
 * toast on failure.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  action,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  action: () => Promise<ActionResult>;
  onDone?: () => void;
}) {
  const [pending, startTransition] = useTransition();

  const run = () => {
    startTransition(async () => {
      const res = await action();
      if (res.ok) {
        toast.success(title.startsWith("Delete") ? "Deleted" : "Done");
        onClose();
        onDone?.();
      } else {
        toast.error(res.error);
      }
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      width="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant={destructive ? "danger" : "primary"} onClick={run} disabled={pending}>
            {pending ? "Working…" : confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">{description}</p>
    </Dialog>
  );
}
