import { isAdminRequest } from "@/lib/admin/session";
import { cjProductCommentsRaw } from "@/lib/suppliers/cj/client";

/**
 * Diagnostic: read a CJ product's reviews and hand back exactly what CJ sent.
 *
 * This exists to answer one question before anything is built on top of it --
 * whose reviews are these? CJ's documentation never says. The data does: the
 * languages, the dates, the spread of country codes and whether the count
 * matches the original listing all point at the answer.
 *
 * Admin only, and read-only. It writes nothing and no storefront page calls
 * it. If the answer turns out to be "buyers of the source listing", these
 * must never be shown as DeckMyCar's own customer reviews.
 */
export async function GET(request: Request) {
  if (!(await isAdminRequest())) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }

  const pid = new URL(request.url).searchParams.get("pid")?.trim();
  if (!pid) {
    return Response.json({ error: "Pass ?pid=<CJ product id>" }, { status: 400 });
  }

  try {
    const result = await cjProductCommentsRaw(pid);
    return Response.json(result);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 502 },
    );
  }
}
