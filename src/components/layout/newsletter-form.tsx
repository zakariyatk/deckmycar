"use client";

import { useState } from "react";
import { useLocale } from "../providers";
import { CheckIcon, MailIcon } from "../ui/icons";
import { cx } from "../ui/primitives";
import { appPath } from "@/lib/base-path";

type State = "idle" | "sending" | "done" | "error";

export function NewsletterForm({ variant = "panel" }: { variant?: "panel" | "inline" }) {
  const { locale, dict } = useLocale();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "sending") return;

    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setState("error");
      setMessage(dict.checkout.invalidEmail);
      return;
    }

    setState("sending");
    setMessage("");
    try {
      const res = await fetch(appPath("/api/newsletter"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, locale }),
      });
      const body = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !body.ok) throw new Error(body.error ?? "failed");
      setState("done");
      setMessage(dict.footer.subscribed);
      setEmail("");
    } catch {
      setState("error");
      setMessage(dict.common.error);
    }
  }

  if (state === "done") {
    return (
      <p className="flex items-center gap-2 text-sm text-ok">
        <CheckIcon width={16} height={16} />
        {message}
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="w-full" noValidate>
      <div
        className={cx(
          "flex flex-col gap-2.5",
          variant === "panel" ? "sm:flex-row" : "sm:flex-row",
        )}
      >
        <label className="relative flex-1">
          <span className="sr-only">{dict.footer.newsletterPlaceholder}</span>
          <MailIcon
            className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-faint"
            width={17}
            height={17}
          />
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (state === "error") setState("idle");
            }}
            placeholder={dict.footer.newsletterPlaceholder}
            autoComplete="email"
            inputMode="email"
            aria-invalid={state === "error"}
            className={cx(
              "h-12 w-full rounded-full border bg-ink-2 ps-11 pe-4 text-[14px] text-fg",
              "placeholder:text-faint focus:outline-none focus:ring-0",
              state === "error"
                ? "border-bad/60 focus:border-bad"
                : "border-line-2 focus:border-gold",
            )}
          />
        </label>
        <button
          type="submit"
          disabled={state === "sending"}
          className={cx(
            "h-12 shrink-0 rounded-full bg-gold px-7 font-display text-[11px] font-semibold uppercase",
            "tracking-[0.14em] text-ink transition-colors hover:bg-gold-bright",
            "disabled:opacity-50",
          )}
        >
          {state === "sending" ? dict.common.loading : dict.footer.subscribe}
        </button>
      </div>
      {state === "error" && message ? (
        <p className="mt-2 text-[12px] text-bad">{message}</p>
      ) : null}
    </form>
  );
}
