"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { requireUser } from "@/server/session";
import { markAllRead } from "@/server/notify";
import type { ActionResult } from "@/types";

/**
 * Notification server actions. Marking rows read only ever touches the
 * current user's notifications.
 */

function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Invalid input" };
  }
  console.error("[notification action]", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function markAllReadAction(): Promise<ActionResult> {
  try {
    const user = await requireUser();
    markAllRead(user.id);
    revalidatePath("/notifications");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function markReadAction(notificationId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const id = z.string().min(1).parse(notificationId);
    getDb()
      .prepare(`UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL`)
      .run(new Date().toISOString(), id, user.id);
    revalidatePath("/notifications");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
