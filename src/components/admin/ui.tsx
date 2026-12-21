import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "@/components/ui/primitives";

/* =========================================================================
   Admin UI kit
   -------------------------------------------------------------------------
   Deliberately plainer than the storefront: dense tables, visible labels,
   no decorative motion. An operator reading twenty orders wants legibility,
   not atmosphere.
   ========================================================================= */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
      <div className="min-w-0">
        <h1 className="font-display text-[26px] leading-tight text-fg">{title}</h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  description,
  footer,
  children,
  className,
}: {
  title?: string;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "overflow-hidden rounded-2xl border border-line bg-card",
        className,
      )}
    >
      {title ? (
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-[15px] tracking-wide text-fg">{title}</h2>
          {description ? (
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
      ) : null}
      <div className="px-5 py-5">{children}</div>
      {footer ? (
        <div className="border-t border-line bg-ink-2/60 px-5 py-3.5">{footer}</div>
      ) : null}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "gold" | "ok" | "warn";
}) {
  const tones = {
    neutral: "text-fg",
    gold: "text-gold",
    ok: "text-ok",
    warn: "text-warn",
  } as const;
  return (
    <div className="rounded-2xl border border-line bg-card px-5 py-4">
      <p className="font-display text-[10.5px] uppercase tracking-[0.16em] text-faint">
        {label}
      </p>
      <p className={cx("mt-2 font-display text-[26px] leading-none", tones[tone])}>
        {value}
      </p>
      {hint ? <p className="mt-2 text-[12px] leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}

/* --- Tables -------------------------------------------------------------- */

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[640px] border-collapse text-[13px]">{children}</table>
    </div>
  );
}

export function Th({
  children,
  align = "start",
  className,
}: {
  children?: ReactNode;
  align?: "start" | "end" | "center";
  className?: string;
}) {
  return (
    <th
      className={cx(
        "border-b border-line pb-2.5 font-display text-[10.5px] font-semibold uppercase tracking-[0.14em] text-faint",
        align === "end" && "text-end",
        align === "center" && "text-center",
        align === "start" && "text-start",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  align = "start",
  className,
}: {
  children?: ReactNode;
  align?: "start" | "end" | "center";
  className?: string;
}) {
  return (
    <td
      className={cx(
        "border-b border-line/60 py-3 align-middle text-fg",
        align === "end" && "text-end",
        align === "center" && "text-center",
        className,
      )}
    >
      {children}
    </td>
  );
}

/* --- Form controls ------------------------------------------------------- */

const CONTROL =
  "w-full rounded-lg border border-line-2 bg-ink-2 px-3 py-2.5 text-[13.5px] text-fg " +
  "placeholder:text-faint outline-none transition focus:border-gold " +
  "focus:ring-1 focus:ring-gold/40 disabled:opacity-50";

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("min-w-0", className)}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block font-display text-[11px] uppercase tracking-[0.12em] text-muted"
      >
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-[11.5px] leading-snug text-faint">{hint}</p> : null}
    </div>
  );
}

export function Input({ className, ...rest }: ComponentPropsWithoutRef<"input">) {
  return <input className={cx(CONTROL, className)} {...rest} />;
}

export function Textarea({ className, ...rest }: ComponentPropsWithoutRef<"textarea">) {
  return <textarea className={cx(CONTROL, "min-h-24 resize-y", className)} {...rest} />;
}

export function Select({ className, ...rest }: ComponentPropsWithoutRef<"select">) {
  return (
    <select
      className={cx(CONTROL, "appearance-none bg-no-repeat pe-9", className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5l5-5' stroke='%23A6ACB8' stroke-width='1.6' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")",
        backgroundPosition: "right 0.85rem center",
      }}
      {...rest}
    />
  );
}

export function Checkbox({
  label,
  hint,
  ...rest
}: ComponentPropsWithoutRef<"input"> & { label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-fg">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#D9A441]"
        {...rest}
      />
      <span className="min-w-0">
        {label}
        {hint ? <span className="mt-0.5 block text-[11.5px] text-faint">{hint}</span> : null}
      </span>
    </label>
  );
}

/* --- Status pills -------------------------------------------------------- */

const PILL =
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 " +
  "font-display text-[10px] font-semibold uppercase tracking-[0.1em]";

export function Pill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "gold" | "ok" | "warn" | "bad" | "info";
}) {
  const tones = {
    neutral: "border-line-2 bg-ink-2 text-muted",
    gold: "border-gold/40 bg-gold/10 text-gold",
    ok: "border-ok/30 bg-ok/15 text-ok",
    warn: "border-warn/30 bg-warn/15 text-warn",
    bad: "border-bad/30 bg-bad/15 text-bad",
    info: "border-info/30 bg-info/15 text-info",
  } as const;
  return <span className={cx(PILL, tones[tone])}>{children}</span>;
}

/* --- Flash messages ------------------------------------------------------ */

/**
 * Server actions redirect back with ?ok= or ?err=, so a successful save
 * survives the redirect without any client state.
 */
export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  const message = ok ?? err ?? "";
  return (
    <div
      role="status"
      className={cx(
        "mb-5 rounded-xl border px-4 py-3 text-[13px]",
        ok
          ? "border-ok/30 bg-ok/10 text-ok"
          : "border-bad/30 bg-bad/10 text-bad",
      )}
    >
      {message}
    </div>
  );
}
