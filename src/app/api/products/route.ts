import { NextResponse } from "next/server";
import { productsByIds, ratingsFor } from "@/lib/catalog";

/**
 * Look up products by id. Used by the recently-viewed rail and the cart,
 * which both hold ids in localStorage rather than whole product records.
 *
 * Returns PublicProduct only — `productsByIds` strips supplier cost, SKU and
 * URL before anything leaves the server.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = searchParams.get("ids") ?? "";

  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);

  if (ids.length === 0) {
    return NextResponse.json({ products: [], ratings: {} });
  }

  const found = await productsByIds(ids);
  // Preserve the order the caller asked for (most-recent-first for views).
  const order = new Map(ids.map((id, i) => [id, i]));
  found.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  return NextResponse.json({ products: found, ratings: ratingsFor(found) });
}
