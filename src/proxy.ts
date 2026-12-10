import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/setup", "/login", "/api/setup", "/api/auth", "/api/mcp", "/api/health", "/api/internal"];
const SESSION_COOKIE = "thinkarr_session";

export function proxy(request: NextRequest) {
  // Defence-in-depth: block the header used in CVE-2025-29927 style middleware
  // bypass attacks. Next.js uses this header internally for subrequests — it
  // must never arrive from an external client.
  if (request.headers.get("x-middleware-subrequest")) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }

  const { pathname } = request.nextUrl;

  // Only the new fragment-based landing page is public. Tokens never enter its
  // HTTP URL; all challenge/session validation happens in the POST APIs.
  if (pathname === "/mcp/connect" || pathname === "/mcp/connect/") {
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  }

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Allow static assets and Next.js internals
  if (pathname.startsWith("/_next") || pathname.startsWith("/favicon")) {
    return NextResponse.next();
  }

  // PWA assets must be publicly accessible so browsers can validate installability
  // without a session cookie (Chrome's background PWA checker runs unauthenticated)
  if (
    pathname === "/manifest.json" ||
    pathname === "/sw.js" ||
    /^\/icon[\w.-]*\.(png|svg)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Check for session cookie on protected routes
  const hasSession = request.cookies.has(SESSION_COOKIE);
  if (!hasSession) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl, {
      // Next.js emits the redirect destination as a plain-text response body.
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
