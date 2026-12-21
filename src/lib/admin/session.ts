import "server-only";

import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifySessionToken } from "@/lib/admin-auth";

/* =========================================================================
   Admin session checks for server components and server actions
   -------------------------------------------------------------------------
   `src/middleware.ts` already blocks unauthenticated requests to /admin and
   /api/admin. This is the second lock: server actions are POSTs to a route
   and middleware does cover them, but a single missed matcher entry should
   not be the only thing standing between a stranger and supplier costs.
   Every mutating action calls requireAdmin() before it touches the store.
   ========================================================================= */

export async function isAdminRequest(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(ADMIN_COOKIE)?.value, process.env.ADMIN_PASSWORD);
}

/** Throws unless the caller holds a valid admin session. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdminRequest())) {
    throw new Error("Unauthorised: admin session required.");
  }
}
