import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";

/**
 * Edge gateway for route protection.
 *
 * NOTE: this only checks cookie PRESENCE — it cannot validate the session
 * against the database (SQLite is not available in the edge runtime). Real
 * authentication is enforced server-side by `requireUser()` in every server
 * component / server action. A stale or forged cookie value simply leads to
 * /dashboard, where requireUser() redirects to /login.
 */

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/workspaces",
  "/projects",
  "/tasks",
  "/team",
  "/analytics",
  "/notifications",
  "/settings",
] as const;

const AUTH_PAGES = ["/login", "/register"] as const;

function matches(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  // Unauthenticated visitor hitting a protected app route → login, preserving
  // the destination (including query string) in ?next=.
  if (!hasSessionCookie) {
    const protectedPath = PROTECTED_PREFIXES.find((p) => matches(pathname, p));
    if (protectedPath) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }

  // Already holding a session cookie on login/register → straight to the app.
  if (hasSessionCookie && AUTH_PAGES.some((p) => matches(pathname, p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/workspaces/:path*",
    "/projects/:path*",
    "/tasks/:path*",
    "/team/:path*",
    "/analytics/:path*",
    "/notifications/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
