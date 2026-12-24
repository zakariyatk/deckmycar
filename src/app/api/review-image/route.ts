/**
 * Serves a reviewer's photo through this site's own domain.
 *
 * Product photos are downloaded and re-hosted, which is better, but review
 * photos cannot be: they arrive whenever the admin refreshes reviews, and a
 * server on shared hosting cannot commit files to the repository. So they
 * are proxied instead. The customer's browser only ever sees
 * deckmycar.adddots.com, which is the point -- the whole catalogue was moved
 * off the supplier's CDN precisely so their name is not in the page source.
 *
 * This is an allowlist, not a proxy. Anything that is not an image on a host
 * we already source from is refused, because a fetcher that takes any URL
 * from a query string is an open relay into whatever the server can reach.
 */

const ALLOWED_HOST_SUFFIXES = [
  ".cjdropshipping.com",
  ".aliyuncs.com",
];

const MAX_BYTES = 3 * 1024 * 1024;

function allowed(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  const ok = ALLOWED_HOST_SUFFIXES.some(
    (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
  );
  return ok ? url : null;
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("u");
  if (!raw) return new Response("Missing u", { status: 400 });

  const target = allowed(raw);
  if (!target) return new Response("Not an allowed image host", { status: 400 });

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: { Accept: "image/*" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return new Response("Upstream failed", { status: 502 });
  }

  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) {
    return new Response("Not an image", { status: 502 });
  }

  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_BYTES) {
    return new Response("Too large", { status: 502 });
  }

  return new Response(body, {
    headers: {
      "content-type": type,
      // These never change: the supplier mints a new URL rather than
      // editing a photo in place.
      "cache-control": "public, max-age=31536000, immutable",
      "content-length": String(body.byteLength),
      "x-content-type-options": "nosniff",
    },
  });
}
