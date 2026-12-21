import { NextResponse } from "next/server";
import { findOrderById } from "@/lib/db";
import { toCustomerOrder } from "@/lib/orders";

/**
 * Look up one order by its opaque id.
 *
 * The id is a UUID that only the person who placed the order receives, so
 * it acts as the capability to view it. The short DMC- reference is NOT
 * accepted here — it is short enough to guess, and guessing it would expose
 * someone else's name, phone number and address.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  const order = await findOrderById(id);
  if (!order) {
    return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(
    { ok: true, order: toCustomerOrder(order) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
