import type { z } from "zod";

/**
 * Small client-side form helpers shared by the auth, workspace, settings and
 * notification forms. Placed under components/layout (Task 3-a's directory)
 * so no shared contract surface is modified.
 */

/** Flatten a ZodError into a `{ field: message }` record for inline errors. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Password rule hint, matching registerSchema in @/server/validators. */
export const PASSWORD_HINT = "At least 8 characters, with a letter and a number.";
