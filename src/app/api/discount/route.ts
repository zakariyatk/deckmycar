import { NextResponse } from "next/server";
import { resolveDiscount } from "@/lib/orders";

/**
 * Checks a discount code against a subtotal and reports what it is worth.
 * The real discount is applied again server-side when the order is placed,
 * so this endpoint is a convenience, not the source of truth.
 */
export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  const body = payload as { code?: unknown; subtotal?: unknown };
  const code = typeof body.code === "string" ? body.code.trim().slice(0, 40) : "";
  const subtotal = typeof body.subtotal === "number" && body.subtotal > 0 ? body.subtotal : 0;

  if (!code) {
    return NextResponse.json({ ok: false, error: "Enter a code" }, { status: 400 });
  }

  const discount = await resolveDiscount(code, subtotal);
  if (!discount) {
    return NextResponse.json(
      { ok: false, error: "That code isn't valid for this order" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    discount: {
      code: discount.code,
      kind: discount.kind,
      value: discount.value,
      minSubtotal: discount.minSubtotal,
      active: discount.active,
      expiresAt: discount.expiresAt,
      usageLimit: discount.usageLimit,
      timesUsed: discount.timesUsed,
    },
  });
}
