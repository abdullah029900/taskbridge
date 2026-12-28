import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db";
import { generateToken, hashToken, newId } from "@/server/auth";
import { SESSION_COOKIE, SESSION_TTL_DAYS } from "@/lib/constants";
import type { User } from "@/types";

/**
 * Session management. Sessions are stored in the database; the browser only
 * holds an opaque random token in an httpOnly cookie.
 */

function expiryDate(): string {
  return new Date(Date.now() + SESSION_TTL_DAYS * 86_400_000).toISOString();
}

export async function createSession(userId: string): Promise<string> {
  const db = getDb();
  const { token, tokenHash } = generateToken();
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(newId(), userId, tokenHash, expiryDate(), new Date().toISOString());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(expiryDate()),
    path: "/",
  });
  return token;
}

export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(hashToken(token), new Date().toISOString()) as User | undefined;
  return row ?? null;
}

/** For server components: returns the user or redirects to /login. */
export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    getDb()
      .prepare(`DELETE FROM sessions WHERE token_hash = ?`)
      .run(hashToken(token));
  }
  jar.delete(SESSION_COOKIE);
}

/** Remove expired sessions lazily (called on login). */
export async function pruneSessions(): Promise<void> {
  getDb()
    .prepare(`DELETE FROM sessions WHERE expires_at <= ?`)
    .run(new Date().toISOString());
}
