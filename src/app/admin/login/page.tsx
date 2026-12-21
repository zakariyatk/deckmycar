import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ADMIN_COOKIE,
  createSessionToken,
  isAdminConfigured,
  passwordMatches,
} from "@/lib/admin-auth";
import { Button } from "@/components/ui/primitives";
import { Field, Input } from "@/components/admin/ui";
import { LogoMark } from "@/components/layout/logo";
import { AlertIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

/** Only same-origin admin paths are accepted, so ?next= can't be an open redirect. */
function safeNext(value: string | undefined): string {
  if (!value) return "/admin";
  if (!value.startsWith("/admin") || value.startsWith("//")) return "/admin";
  return value;
}

async function signIn(formData: FormData) {
  "use server";

  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!(await passwordMatches(password, process.env.ADMIN_PASSWORD))) {
    redirect(`/admin/login?e=1&next=${encodeURIComponent(next)}`);
  }

  const token = await createSessionToken(process.env.ADMIN_PASSWORD as string);
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 12 * 60 * 60,
  });

  redirect(next);
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNext(
    Array.isArray(params.next) ? params.next[0] : params.next,
  );
  const failed = params.e === "1";
  const configured = isAdminConfigured();

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink px-4 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <LogoMark size={40} />
          <div>
            <p className="font-display text-[17px] tracking-[0.1em] text-fg">
              DECK<span className="text-gold">MY</span>CAR
            </p>
            <p className="mt-1 font-display text-[10px] uppercase tracking-[0.24em] text-faint">
              Store administration
            </p>
          </div>
        </div>

        {!configured ? (
          <div className="rounded-2xl border border-warn/30 bg-warn/[0.07] px-5 py-5">
            <div className="flex items-start gap-3">
              <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-warn" />
              <div className="text-[13px] leading-relaxed text-muted">
                <p className="font-display text-[13px] text-warn">
                  No admin passphrase configured
                </p>
                <p className="mt-2">
                  Set <code className="text-fg">ADMIN_PASSWORD</code> (at least 8
                  characters) in <code className="text-fg">.env.local</code> and restart
                  the server. Until then the admin cannot be opened by anyone,
                  including you.
                </p>
                <p className="mt-2 text-faint">
                  This shared passphrase is a build-time gate. Before launch, replace it
                  with per-person accounts — the Supabase schema already has the{" "}
                  <code className="text-fg">admin_users</code> table for it.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form
            action={signIn}
            className="rounded-2xl border border-line bg-card px-6 py-6"
          >
            <input type="hidden" name="next" value={next} />

            {failed ? (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-[13px] text-bad"
              >
                That passphrase was not accepted.
              </p>
            ) : null}

            <Field label="Admin passphrase" htmlFor="password">
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                autoFocus
              />
            </Field>

            <Button type="submit" className="mt-5 w-full">
              Sign in
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-[12px] text-faint">
          <Link href="/" className="underline-offset-4 hover:text-gold hover:underline">
            Back to the storefront
          </Link>
        </p>
      </div>
    </div>
  );
}
