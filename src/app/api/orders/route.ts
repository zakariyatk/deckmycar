import { NextResponse } from "next/server";
import { createOrder, toCustomerOrder } from "@/lib/orders";
import { readSettings } from "@/lib/db";

/** Simple per-IP throttle so the endpoint can't be hammered. */
const recent = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;

function rateLimited(key: string): boolean {
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  recent.set(key, hits);
  return hits.length > MAX_PER_WINDOW;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  const body = payload as {
    lines?: Array<{ productId: string; quantity: number }>;
    address?: unknown;
    paymentMethod?: string;
    discountCode?: string | null;
  };

  const method = body.paymentMethod;
  if (method !== "cod" && method !== "card" && method !== "apple_pay") {
    return NextResponse.json(
      { ok: false, error: "Choose a payment method", field: "paymentMethod" },
      { status: 400 },
    );
  }

  const settings = await readSettings();
  const result = await createOrder(
    {
      lines: body.lines ?? [],
      // Validated inside createOrder; cast is safe because every field is
      // re-read and sanitised there.
      address: body.address as never,
      paymentMethod: method,
      discountCode: body.discountCode ?? null,
    },
    settings,
  );

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, field: result.field },
      { status: result.status },
    );
  }

  return NextResponse.json({
    ok: true,
    // `id` is the unguessable lookup key the client stores; `reference` is
    // the short code a customer quotes to support.
    id: result.order.id,
    reference: result.order.reference,
    order: toCustomerOrder(result.order),
  });
}
