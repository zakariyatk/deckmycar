/* =========================================================================
   Admin access control
   -------------------------------------------------------------------------
   THIS IS A DEVELOPMENT GATE, NOT A USER SYSTEM.

   It checks one shared passphrase (ADMIN_PASSWORD) and issues a signed,
   httpOnly, SameSite=Lax session cookie. That is enough to keep the admin
   closed while the store is being built, and it is honest about what it is.

   Before launch, replace it with Supabase Auth plus the `admin_users` table
   and `is_admin()` function already defined in supabase/schema.sql, so that
   access is per-person, revocable and auditable.

   Written with Web Crypto only, so the same code runs in middleware (Edge)
   and in server components.
   ========================================================================= */

export const ADMIN_COOKIE = "dmc_admin";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function enc(text: string): Uint8Array<ArrayBuffer> {
  // Typed as ArrayBuffer-backed so it satisfies BufferSource for Web Crypto.
  return new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    enc(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** True only when an admin passphrase has actually been configured. */
export function isAdminConfigured(): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  return typeof pw === "string" && pw.length >= 8;
}

export async function createSessionToken(secret: string): Promise<string> {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = `${expires}`;
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc(payload)));
  return `${payload}.${toBase64Url(sig)}`;
}

/**
 * Verifies a session cookie. Returns false for a missing, malformed,
 * expired or badly signed token — never throws.
 */
export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
): Promise<boolean> {
  if (!token || !secret || secret.length < 8) return false;

  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;

  const payload = token.slice(0, dot);
  const sigPart = token.slice(dot + 1);

  const expires = Number(payload);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;

  try {
    const key = await hmacKey(secret);
    // crypto.subtle.verify is constant-time, so this does not leak the
    // signature through timing.
    return await crypto.subtle.verify("HMAC", key, fromBase64Url(sigPart), enc(payload));
  } catch {
    return false;
  }
}

/** Constant-time passphrase comparison. */
export async function passwordMatches(
  candidate: string,
  expected: string | undefined,
): Promise<boolean> {
  if (!expected || expected.length < 8) return false;

  // Compare digests rather than raw strings so length differences don't
  // short-circuit the comparison.
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc(candidate)),
    crypto.subtle.digest("SHA-256", enc(expected)),
  ]);
  const av = new Uint8Array(a);
  const bv = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < av.length; i++) diff |= av[i] ^ bv[i];
  return diff === 0;
}
