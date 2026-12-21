import { NextResponse } from "next/server";
import { addSubscriber } from "@/lib/db";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Very small in-memory rate limit. Replace with a shared store behind a CDN. */
const recent = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

function rateLimited(key: string): boolean {
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  recent.set(key, hits);
  return hits.length > MAX_PER_WINDOW;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json(
      { ok: false, error: "Too many requests" },
      { status: 429 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }

  const body = payload as { email?: unknown; locale?: unknown };
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const locale = body.locale === "ar" ? "ar" : "en";

  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ ok: false, error: "Invalid email" }, { status: 400 });
  }

  await addSubscriber({
    email,
    locale,
    subscribedAt: new Date().toISOString(),
  });

  // An already-subscribed address returns ok too, so this endpoint can't be
  // used to probe whether a given email is on the list.
  return NextResponse.json({ ok: true });
}
