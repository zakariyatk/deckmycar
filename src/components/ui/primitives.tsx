import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { StarIcon } from "./icons";
import type { RatingSummary, StockStatus } from "@/lib/types";

/* =========================================================================
   Shared primitives
   ========================================================================= */

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* --- Button -------------------------------------------------------------- */

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-gold text-ink hover:bg-gold-bright active:bg-gold-dim font-semibold shadow-[0_8px_24px_-12px_rgba(217,164,65,0.8)]",
  secondary:
    "border border-line-2 bg-transparent text-fg hover:border-gold hover:text-gold",
  ghost: "text-muted hover:text-fg hover:bg-card-2",
  danger: "border border-bad/40 text-bad hover:bg-bad/10",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 px-3.5 text-[13px]",
  md: "h-11 px-5 text-sm",
  lg: "h-13 px-7 text-sm",
};

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full transition-all duration-200 " +
  "disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap " +
  "font-display tracking-[0.06em] uppercase";

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return cx(BUTTON_BASE, VARIANTS[variant], SIZES[size], extra);
}

interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "primary", size = "md", className, ...rest }: ButtonProps) {
  return <button className={buttonClass(variant, size, className)} {...rest} />;
}

interface ButtonLinkProps extends ComponentPropsWithoutRef<typeof Link> {
  variant?: Variant;
  size?: Size;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}

/* --- Badge --------------------------------------------------------------- */

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "gold" | "ok" | "warn" | "bad" | "info";
  className?: string;
}) {
  const tones = {
    neutral: "bg-ink-2/90 text-muted border-line-2",
    gold: "bg-gold text-ink border-gold",
    ok: "bg-ok/15 text-ok border-ok/30",
    warn: "bg-warn/15 text-warn border-warn/30",
    bad: "bg-bad/15 text-bad border-bad/30",
    info: "bg-info/15 text-info border-info/30",
  } as const;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5",
        "font-display text-[10px] font-semibold uppercase tracking-[0.12em]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* --- Section heading ----------------------------------------------------- */

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
  align = "start",
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  align?: "start" | "center";
}) {
  return (
    <div
      className={cx(
        "mb-9 flex flex-col gap-5 md:flex-row md:items-end md:justify-between",
        align === "center" && "md:flex-col md:items-center md:text-center",
      )}
    >
      <div className={cx("max-w-2xl", align === "center" && "text-center")}>
        {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
        <h2 className="text-[clamp(1.6rem,3.4vw,2.5rem)]">{title}</h2>
        {subtitle ? (
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/* --- Star rating ---------------------------------------------------------
   Renders nothing when a product has no reviews. We never show an empty
   five-star row, because a row of grey stars still reads as "rated".
   ------------------------------------------------------------------------ */

export function StarRating({
  summary,
  size = 14,
  showCount = true,
  emptyLabel,
}: {
  summary: RatingSummary;
  size?: number;
  showCount?: boolean;
  emptyLabel?: string;
}) {
  if (summary.average === null || summary.count === 0) {
    return emptyLabel ? (
      <span className="text-[12px] text-faint">{emptyLabel}</span>
    ) : null;
  }
  return (
    <span className="inline-flex items-center gap-1.5" aria-label={`${summary.average} out of 5`}>
      <span className="inline-flex text-gold">
        {[0, 1, 2, 3, 4].map((i) => (
          <StarIcon
            key={i}
            width={size}
            height={size}
            fillLevel={Math.max(0, Math.min(1, summary.average! - i))}
          />
        ))}
      </span>
      {showCount ? (
        <span className="text-[12px] text-faint">({summary.count})</span>
      ) : null}
    </span>
  );
}

/* --- Stock pill ---------------------------------------------------------- */

export function StockPill({
  stock,
  labels,
}: {
  stock: StockStatus;
  labels: { inStock: string; lowStock: string; outOfStock: string; preorder: string };
}) {
  if (stock === "in_stock") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-ok">
        <span className="h-1.5 w-1.5 rounded-full bg-ok" />
        {labels.inStock}
      </span>
    );
  }
  if (stock === "low_stock") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-warn">
        <span className="h-1.5 w-1.5 rounded-full bg-warn animate-pulse-soft" />
        {labels.lowStock}
      </span>
    );
  }
  if (stock === "preorder") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-info">
        <span className="h-1.5 w-1.5 rounded-full bg-info" />
        {labels.preorder}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-faint">
      <span className="h-1.5 w-1.5 rounded-full bg-faint" />
      {labels.outOfStock}
    </span>
  );
}

/* --- Empty state --------------------------------------------------------- */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-sheen flex flex-col items-center gap-4 px-6 py-16 text-center">
      {icon ? (
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-line-2 bg-ink-2 text-faint">
          {icon}
        </div>
      ) : null}
      <h3 className="text-xl">{title}</h3>
      {body ? <p className="max-w-sm text-sm leading-relaxed text-muted">{body}</p> : null}
      {action}
    </div>
  );
}

/* --- Notice -------------------------------------------------------------- */

export function Notice({
  tone = "info",
  icon,
  title,
  children,
}: {
  tone?: "info" | "warn" | "ok";
  icon?: ReactNode;
  title?: string;
  children: ReactNode;
}) {
  const tones = {
    info: "border-info/25 bg-info/[0.07] text-info",
    warn: "border-warn/25 bg-warn/[0.07] text-warn",
    ok: "border-ok/25 bg-ok/[0.07] text-ok",
  } as const;
  return (
    <div className={cx("flex gap-3 rounded-xl border px-4 py-3.5", tones[tone])}>
      {icon ? <div className="mt-0.5 shrink-0">{icon}</div> : null}
      <div className="min-w-0">
        {title ? (
          <p className="font-display text-[13px] font-semibold tracking-wide">{title}</p>
        ) : null}
        <div className="text-[13px] leading-relaxed text-muted">{children}</div>
      </div>
    </div>
  );
}

/* --- Skeleton ------------------------------------------------------------ */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton rounded-lg", className)} />;
}
