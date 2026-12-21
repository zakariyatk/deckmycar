import type { ReactNode } from "react";
import Link from "next/link";
import { cx } from "@/components/ui/primitives";
import { ChevronRight } from "@/components/ui/icons";

/* =========================================================================
   Content page shell
   -------------------------------------------------------------------------
   Used by the policy, about, contact and FAQ pages so they read as one
   document set rather than seven differently-styled pages.
   ========================================================================= */

export function ContentPage({
  title,
  intro,
  updated,
  children,
  aside,
}: {
  title: string;
  intro?: string;
  /** ISO date this document was last changed. */
  updated?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="shell py-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex items-center gap-1.5 text-[12px] text-faint">
          <li>
            <Link href="/" className="hover:text-gold">
              Home
            </Link>
          </li>
          <li aria-hidden="true">
            <ChevronRight width={13} height={13} className="flip-x" />
          </li>
          <li className="text-muted">{title}</li>
        </ol>
      </nav>

      <div
        className={cx(
          "grid gap-10",
          aside ? "lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-14" : "max-w-3xl",
        )}
      >
        <div className="min-w-0">
          <header className="mb-8 border-b border-line pb-7">
            <h1 className="text-[clamp(1.8rem,4.5vw,2.75rem)] leading-[1.1]">{title}</h1>
            {intro ? (
              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-muted">
                {intro}
              </p>
            ) : null}
            {updated ? (
              <p className="mt-4 font-display text-[10.5px] uppercase tracking-[0.16em] text-faint">
                Last updated{" "}
                {new Date(updated).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            ) : null}
          </header>

          <div className="space-y-7">{children}</div>
        </div>

        {aside ? <aside className="space-y-4">{aside}</aside> : null}
      </div>
    </div>
  );
}

export function Section({
  heading,
  id,
  children,
}: {
  heading: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28">
      <h2 className="mb-3 font-display text-[18px] leading-snug text-fg">{heading}</h2>
      <div className="space-y-3.5 text-[14.5px] leading-[1.75] text-muted">{children}</div>
    </section>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

export function UL({ children }: { children: ReactNode }) {
  return (
    <ul className="space-y-2 ps-1">
      {children}
    </ul>
  );
}

export function LI({ children }: { children: ReactNode }) {
  return (
    <li className="relative ps-5">
      <span
        aria-hidden="true"
        className="absolute start-0 top-[0.65em] h-1.5 w-1.5 rounded-full bg-gold/70"
      />
      {children}
    </li>
  );
}

export function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn";
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rounded-xl border px-4 py-3.5 text-[13.5px] leading-relaxed",
        tone === "warn"
          ? "border-warn/25 bg-warn/[0.06]"
          : "border-info/25 bg-info/[0.06]",
      )}
    >
      {title ? (
        <p
          className={cx(
            "mb-1 font-display text-[12px] uppercase tracking-[0.1em]",
            tone === "warn" ? "text-warn" : "text-info",
          )}
        >
          {title}
        </p>
      ) : null}
      <div className="text-muted">{children}</div>
    </div>
  );
}

export function SideCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-[14px] border border-line bg-card p-5">
      <h2 className="mb-3 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
        {title}
      </h2>
      <div className="space-y-2.5 text-[13.5px] leading-relaxed text-muted">
        {children}
      </div>
    </div>
  );
}
