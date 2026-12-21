/* =========================================================================
   Base path
   -------------------------------------------------------------------------
   The app can be served from a sub-path of a domain, for example
   https://adddots.com/deckmycar, by setting NEXT_PUBLIC_BASE_PATH. The same
   value feeds `basePath` in next.config.ts.

   Next.js rewrites `<Link href>` and router navigations for you. It does
   NOT rewrite anything you build yourself: a `fetch("/api/...")` or a raw
   `<form action="/...">` would hit the host's root and 404. Those go
   through `appPath()`.

   Left unset — which is the case for deckmycar.com and for local
   development — every value here is an empty string and nothing changes.
   ========================================================================= */

/** "" or a path like "/deckmycar", never with a trailing slash. */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");

/**
 * Prefixes an absolute in-app path with the base path.
 * Use for `fetch` URLs and for form `action` attributes.
 */
export function appPath(path: string): string {
  if (!BASE_PATH) return path;
  return path.startsWith("/") ? `${BASE_PATH}${path}` : `${BASE_PATH}/${path}`;
}
