"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/server/db";
import { generateToken, hashPassword, hashToken, newId, verifyPassword } from "@/server/auth";
import { requireUser } from "@/server/session";
import { SESSION_COOKIE } from "@/lib/constants";
import { firstIssue, profileSchema, registerSchema } from "@/server/validators";
import type { ActionResult, User } from "@/types";

/** Users row including the password hash (never sent to the client). */
type UserWithHash = User & { password_hash: string };

/**
 * Account settings server actions: profile updates, password change and
 * email-verification resend. Password changes keep the current session and
 * invalidate all others.
 */

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof z.ZodError) return { ok: false, error: firstIssue(error) };
  if (error instanceof Error && error.name === "HttpError") {
    return { ok: false, error: error.message };
  }
  console.error("[settings action]", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function updateProfileAction(input: {
  name: string;
  avatarColor: string;
}): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = profileSchema.parse(input);

    getDb()
      .prepare(`UPDATE users SET name = ?, avatar_color = ?, updated_at = ? WHERE id = ?`)
      .run(data.name, data.avatarColor, new Date().toISOString(), user.id);

    revalidatePath("/settings");
    revalidatePath("/team");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const data = registerSchema.shape.password.parse(input.newPassword);

    const row = getDb()
      .prepare(`SELECT password_hash FROM users WHERE id = ?`)
      .get(user.id) as UserWithHash | undefined;
    if (!row || !verifyPassword(input.currentPassword, row.password_hash)) {
      return { ok: false, error: "Your current password is incorrect." };
    }
    if (verifyPassword(data, row.password_hash)) {
      return { ok: false, error: "The new password must be different from the current one." };
    }

    const db = getDb();
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
      hashPassword(data),
      new Date().toISOString(),
      user.id
    );

    // Keep the current session; sign out everywhere else.
    const jar = await cookies();
    const currentToken = jar.get(SESSION_COOKIE)?.value;
    if (currentToken) {
      db.prepare(`DELETE FROM sessions WHERE user_id = ? AND token_hash != ?`).run(
        user.id,
        hashToken(currentToken)
      );
    } else {
      db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(user.id);
    }

    revalidatePath("/settings");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function resendVerificationAction(): Promise<
  ActionResult<{ verifyUrl: string }>
> {
  try {
    const user = await requireUser();
    if (user.email_verified) {
      return { ok: false, error: "Your email is already verified." };
    }

    const db = getDb();
    // Invalidate previously issued unused tokens first.
    db.prepare(
      `DELETE FROM auth_tokens WHERE user_id = ? AND type = 'EMAIL_VERIFY' AND used_at IS NULL`
    ).run(user.id);

    const { token, tokenHash } = generateToken();
    db.prepare(
      `INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at, used_at, created_at)
       VALUES (?, ?, 'EMAIL_VERIFY', ?, ?, NULL, ?)`
    ).run(
      newId(),
      user.id,
      tokenHash,
      new Date(Date.now() + EMAIL_VERIFY_TTL_MS).toISOString(),
      new Date().toISOString()
    );

    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    const verifyUrl = `${proto}://${host}/verify-email?token=${token}`;
    console.log(`[dev] Email verification link for ${user.email}: ${verifyUrl}`);

    return { ok: true, data: { verifyUrl } };
  } catch (error) {
    return fail(error);
  }
}
