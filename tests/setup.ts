/**
 * Vitest global setup: mock Next.js server APIs so real server actions and
 * route handlers can be exercised outside the Next runtime.
 */
import { vi } from "vitest";

const g = globalThis as unknown as { __cookieStore: Record<string, string> };
g.__cookieStore = {};

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name in g.__cookieStore ? { value: g.__cookieStore[name] } : undefined,
    set: (name: string, value: string) => {
      g.__cookieStore[name] = value;
    },
    delete: (name: string) => {
      delete g.__cookieStore[name];
    },
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const e = new Error(`REDIRECT:${url}`) as Error & { __isRedirect?: boolean };
    e.__isRedirect = true;
    throw e;
  },
  notFound: () => {
    const e = new Error("NOT_FOUND") as Error & { __isNotFound?: boolean };
    e.__isNotFound = true;
    throw e;
  },
}));
