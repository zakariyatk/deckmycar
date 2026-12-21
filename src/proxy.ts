import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifySessionToken } from "@/lib/admin-auth";

/**
 * Gates every /admin route and admin API behind a valid session cookie.
 *
 * Doing this at the proxy layer means an unauthenticated request never
 * reaches a page that could render supplier costs or customer details — the
 * redirect happens before any of that code runs.
 *
 * (Next.js 16 renamed the `middleware` convention to `proxy`; this file is
 * the renamed version and runs on the Node.js runtime.)
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The login page itself must stay reachable.
  if (pathname === "/admin/login") return NextResponse.next();

  const token = request.cookies.get(ADMIN_COOKIE)?.value;
  const valid = await verifySessionToken(token, process.env.ADMIN_PASSWORD);

  if (valid) return NextResponse.next();

  if (pathname.startsWith("/api/admin")) {
    return NextResponse.json({ ok: false, error: "Unauthorised" }, { status: 401 });
  }

  const url = request.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = pathname === "/admin" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
