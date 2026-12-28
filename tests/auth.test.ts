/** Authentication: password hashing, tokens, sessions, validation. */
import { describe, it, expect, beforeAll } from "vitest";
import { initTestDb, createUser, loginAs, logout, q1 } from "./helpers";
import { getDb } from "@/server/db";
import { hashPassword, verifyPassword, generateToken, hashToken } from "@/server/auth";
import { getSessionUser, createSession } from "@/server/session";
import { registerSchema, loginSchema } from "@/server/validators";

beforeAll(() => initTestDb());

describe("password hashing", () => {
  it("round-trips a valid password", () => {
    const stored = hashPassword("Sup3rSecret!");
    expect(stored.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("Sup3rSecret!", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    const stored = hashPassword("Sup3rSecret!");
    expect(verifyPassword("wrong", stored)).toBe(false);
    expect(verifyPassword("sup3rsecret!", stored)).toBe(false);
  });

  it("salts each hash uniquely", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });

  it("tolerates malformed stored hashes", () => {
    expect(verifyPassword("x", "not-a-hash")).toBe(false);
    expect(verifyPassword("x", "")).toBe(false);
  });
});

describe("tokens", () => {
  it("generates 64-hex-char tokens whose sha256 is verifiable", () => {
    const { token, tokenHash } = generateToken();
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(tokenHash).toBe(hashToken(token));
    expect(tokenHash).not.toBe(token);
  });
});

describe("sessions", () => {
  it("returns the user for a valid session cookie", async () => {
    const user = createUser("session@test.dev", "Session Tester");
    await loginAs(user.id);
    const found = await getSessionUser();
    expect(found?.id).toBe(user.id);
    expect(found?.email).toBe("session@test.dev");
  });

  it("returns null with no cookie", async () => {
    logout();
    expect(await getSessionUser()).toBeNull();
  });

  it("returns null for a token that is not in the database", async () => {
    const user = createUser("ghost@test.dev", "Ghost");
    await createSession(user.id);
    // Tamper with the cookie value.
    const g = globalThis as unknown as { __cookieStore: Record<string, string> };
    g.__cookieStore.tb_session = "f".repeat(64);
    expect(await getSessionUser()).toBeNull();
  });

  it("expires sessions past their TTL", async () => {
    const user = createUser("expired@test.dev", "Expired Session");
    await createSession(user.id);
    getDb().prepare(`UPDATE sessions SET expires_at = '2000-01-01T00:00:00Z'`).run();
    expect(await getSessionUser()).toBeNull();
  });
});

describe("registration validation", () => {
  it("accepts a valid payload and normalizes email", () => {
    const parsed = registerSchema.parse({
      name: "  Abdullah  ",
      email: "  ABDULLAH@Example.COM ",
      password: "Password123",
    });
    expect(parsed.name).toBe("Abdullah");
    expect(parsed.email).toBe("abdullah@example.com");
  });

  it("rejects weak passwords", () => {
    expect(registerSchema.safeParse({ name: "Ab", email: "a@b.co", password: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "Ab", email: "a@b.co", password: "allletters" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "Ab", email: "a@b.co", password: "12345678" }).success).toBe(false);
  });

  it("rejects bad emails and short names", () => {
    expect(registerSchema.safeParse({ name: "Ab", email: "not-an-email", password: "Password123" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "A", email: "a@b.co", password: "Password123" }).success).toBe(false);
  });

  it("login schema requires both fields", () => {
    expect(loginSchema.safeParse({ email: "a@b.co" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
  });
});
