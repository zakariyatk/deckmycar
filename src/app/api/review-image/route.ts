import { internalProductById } from "@/lib/catalog";

/**
 * Serves a reviewer's photo through this site's own domain.
 *
 * Addressed by position -- product, review, image -- and never by URL. An
 * earlier version took the supplier's URL in a query string, which put
 * their hostname straight back into the page source that the whole
 * re-hosting exercise removed, and made this endpoint fetch whatever it was
 * handed. Now the only URLs it can reach are ones already stored in our own
 * database, so there is no open relay here and nothing to leak.
 *
 * Product photos are downloaded and re-hosted instead, which is better.
 * Review photos cannot be: they arrive whenever the admin refreshes
 * reviews, and a server on shared hosting cannot commit files to the repo.
 */

const ALLOWED_HOST_SUFFIXES = [".cjdropshipping.com", ".aliyuncs.com"];
const MAX_BYTES = 3 * 1024 * 1024;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const productId = params.get("p") ?? "";
  const reviewIndex = Number(params.get("r"));
  const imageIndex = Number(params.get("i"));

  if (!productId || !Number.isInteger(reviewIndex) || !Number.isInteger(imageIndex)) {
    return new Response("Bad reference", { status: 400 });
  }

  const product = await internalProductById(productId);
  const source = product?.supplierReviews?.[reviewIndex]?.images?.[imageIndex];
  if (!source) return new Response("No such image", { status: 404 });

  // Belt and braces. The URL came from our own database, but a supplier
  // controls what goes into it, so the host is still checked.
  let target: URL;
  try {
    target = new URL(source);
  } catch {
    return new Response("Unusable source", { status: 502 });
  }
  const host = target.hostname.toLowerCase();
  if (
    target.protocol !== "https:" ||
    !ALLOWED_HOST_SUFFIXES.some((s) => host === s.slice(1) || host.endsWith(s))
  ) {
    return new Response("Unusable source", { status: 502 });
  }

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
  if (body.byteLength > MAX_BYTES) return new Response("Too large", { status: 502 });

  return new Response(body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=31536000, immutable",
      "content-length": String(body.byteLength),
      "x-content-type-options": "nosniff",
    },
  });
}
