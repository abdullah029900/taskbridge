"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db";
import { generateToken, hashPassword, hashToken, newId, verifyPassword } from "@/server/auth";
import { createSession, destroySession, pruneSessions } from "@/server/session";
import { AVATAR_COLORS } from "@/lib/constants";
import {
  firstIssue,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@/server/validators";
import type { ActionResult, User } from "@/types";

/** Users row including the password hash (never sent to the client). */
type UserWithHash = User & { password_hash: string };

/**
 * Authentication server actions. Errors are returned as ActionResult values
 * so client forms can surface them via toast; redirects after success are
 * performed client-side (router.push) so dev-mode links can be shown first.
 * Exception: logoutAction is used directly as a <form action> and redirects
 * server-side to /login.
 */

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

/** Local failure mapper: HttpError → its message, zod → first issue, else generic. */
function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof z.ZodError) return { ok: false, error: firstIssue(error) };
  if (error instanceof Error && error.name === "HttpError") {
    return { ok: false, error: error.message };
  }
  console.error("[auth action]", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

async function baseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Mint a single-use auth token (only its hash is stored) and return the raw value. */
function createAuthToken(
  userId: string,
  type: "EMAIL_VERIFY" | "PASSWORD_RESET",
  ttlMs: number
): string {
  const db = getDb();
  // Invalidate previously issued unused tokens of the same type.
  db.prepare(`DELETE FROM auth_tokens WHERE user_id = ? AND type = ? AND used_at IS NULL`).run(
    userId,
    type
  );
  const { token, tokenHash } = generateToken();
  db.prepare(
    `INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`
  ).run(
    newId(),
    userId,
    type,
    tokenHash,
    new Date(Date.now() + ttlMs).toISOString(),
    new Date().toISOString()
  );
  return token;
}

function findUserByEmail(email: string): UserWithHash | undefined {
  return getDb()
    .prepare(`SELECT * FROM users WHERE email = ?`)
    .get(email) as UserWithHash | undefined;
}

/** Only allow internal redirect targets (no protocol-relative or absolute URLs). */
function safeNext(value: FormDataEntryValue | null): string {
  const raw = typeof value === "string" ? value : "";
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")) return raw;
  return "/dashboard";
}

export async function registerAction(
  formData: FormData
): Promise<ActionResult<{ verifyUrl: string }>> {
  try {
    const input = registerSchema.parse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const db = getDb();
    const existing = findUserByEmail(input.email);
    if (existing) {
      return {
        ok: false,
        error: "An account with this email already exists. Try signing in instead.",
      };
    }

    const now = new Date().toISOString();
    const userId = newId();
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, avatar_color, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(userId, input.email, input.name, hashPassword(input.password), avatarColor, now, now);

    const token = createAuthToken(userId, "EMAIL_VERIFY", EMAIL_VERIFY_TTL_MS);
    const verifyUrl = `${await baseUrl()}/verify-email?token=${token}`;
    // Dev mode: no mailer is configured, so the link is logged and returned.
    console.log(`[dev] Email verification link for ${input.email}: ${verifyUrl}`);

    // Auto-login after registration.
    await createSession(userId);
    await pruneSessions();

    return { ok: true, data: { verifyUrl } };
  } catch (error) {
    return fail(error);
  }
}

export async function loginAction(
  formData: FormData
): Promise<ActionResult<{ redirect: string }>> {
  try {
    const input = loginSchema.parse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    const user = findUserByEmail(input.email);
    if (!user || !verifyPassword(input.password, user.password_hash)) {
      return { ok: false, error: "Invalid email or password" };
    }

    await createSession(user.id);
    await pruneSessions();

    return { ok: true, data: { redirect: safeNext(formData.get("next")) } };
  } catch (error) {
    return fail(error);
  }
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function forgotPasswordAction(
  formData: FormData
): Promise<ActionResult<{ resetUrl?: string }>> {
  try {
    const input = forgotPasswordSchema.parse({ email: formData.get("email") });
    const user = findUserByEmail(input.email);

    // Always answer identically — never reveal whether the email exists.
    if (!user) return { ok: true, data: {} };

    const token = createAuthToken(user.id, "PASSWORD_RESET", PASSWORD_RESET_TTL_MS);
    const resetUrl = `${await baseUrl()}/reset-password?token=${token}`;
    console.log(`[dev] Password reset link for ${input.email}: ${resetUrl}`);
    return { ok: true, data: { resetUrl } };
  } catch (error) {
    return fail(error);
  }
}

export async function resetPasswordAction(formData: FormData): Promise<ActionResult> {
  try {
    const input = resetPasswordSchema.parse({
      token: formData.get("token"),
      password: formData.get("password"),
    });

    const db = getDb();
    const row = db
      .prepare(
        `SELECT * FROM auth_tokens
         WHERE token_hash = ? AND type = 'PASSWORD_RESET' AND used_at IS NULL AND expires_at > ?`
      )
      .get(hashToken(input.token), new Date().toISOString()) as
      | { id: string; user_id: string }
      | undefined;

    if (!row) {
      return {
        ok: false,
        error: "This reset link is invalid or has expired. Request a new one.",
      };
    }

    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
      hashPassword(input.password),
      new Date().toISOString(),
      row.user_id
    );
    db.prepare(`UPDATE auth_tokens SET used_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      row.id
    );
    // Password change invalidates every active session for this account.
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).run(row.user_id);

    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function verifyEmailAction(token: string): Promise<ActionResult> {
  try {
    const input = verifyEmailSchema.parse({ token });

    const db = getDb();
    const row = db
      .prepare(
        `SELECT * FROM auth_tokens
         WHERE token_hash = ? AND type = 'EMAIL_VERIFY' AND used_at IS NULL AND expires_at > ?`
      )
      .get(hashToken(input.token), new Date().toISOString()) as
      | { id: string; user_id: string }
      | undefined;

    if (!row) {
      return {
        ok: false,
        error: "This verification link is invalid or has already been used.",
      };
    }

    db.prepare(`UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      row.user_id
    );
    db.prepare(`UPDATE auth_tokens SET used_at = ? WHERE id = ?`).run(
      new Date().toISOString(),
      row.id
    );

    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
