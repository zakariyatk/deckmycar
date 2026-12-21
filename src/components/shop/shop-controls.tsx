"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SortKey } from "@/lib/catalog";
import { buildShopHref, type ShopQuery } from "@/lib/shop-params";
import { useLocale } from "../providers";
import { ChevronDown, ChevronLeft, ChevronRight, CloseIcon } from "../ui/icons";
import { cx } from "../ui/primitives";
import { categoryName } from "@/data/categories";

export function SortSelect({
  basePath,
  query,
}: {
  basePath: string;
  query: ShopQuery;
}) {
  const { dict } = useLocale();
  const router = useRouter();

  const options: Array<{ value: SortKey; label: string }> = [
    { value: "featured", label: dict.shop.sortFeatured },
    { value: "price-asc", label: dict.shop.sortPriceAsc },
    { value: "price-desc", label: dict.shop.sortPriceDesc },
    { value: "newest", label: dict.shop.sortNewest },
    { value: "best-selling", label: dict.shop.sortBestSelling },
  ];

  return (
    <label className="relative flex items-center">
      <span className="sr-only">{dict.shop.sortBy}</span>
      <select
        value={query.sort}
        onChange={(e) =>
          router.push(
            buildShopHref(basePath, { ...query, sort: e.target.value as SortKey, page: 1 }),
            { scroll: false },
          )
        }
        className="h-11 appearance-none rounded-full border border-line-2 bg-ink-2 ps-4 pe-10 font-display text-[11.5px] uppercase tracking-[0.1em] text-fg transition-colors hover:border-gold focus:border-gold focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-ink-2 font-sans normal-case tracking-normal">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        width={15}
        height={15}
        className="pointer-events-none absolute end-4 text-faint"
      />
    </label>
  );
}

/* ------------------------------------------------------------------------ */

export function ActiveFilterChips({
  basePath,
  query,
}: {
  basePath: string;
  query: ShopQuery;
}) {
  const { locale, dict } = useLocale();
  const router = useRouter();

  interface Chip {
    label: string;
    next: Partial<ShopQuery>;
  }

  const chips: Chip[] = [];

  for (const c of query.categories ?? []) {
    chips.push({
      label: categoryName(c, locale),
      next: { categories: (query.categories ?? []).filter((x) => x !== c) },
    });
  }
  for (const b of query.brands ?? []) {
    chips.push({
      label: b,
      next: { brands: (query.brands ?? []).filter((x) => x !== b) },
    });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    chips.push({
      label: `${query.minPrice ?? dict.shop.min} – ${query.maxPrice ?? dict.shop.max} QAR`,
      next: { minPrice: undefined, maxPrice: undefined },
    });
  }
  if (query.inStockOnly) {
    chips.push({ label: dict.shop.inStockOnly, next: { inStockOnly: false } });
  }
  if (query.newArrivalsOnly) {
    chips.push({ label: dict.shop.newArrivalsOnly, next: { newArrivalsOnly: false } });
  }
  if (query.bestSellersOnly) {
    chips.push({ label: dict.shop.bestSellersOnly, next: { bestSellersOnly: false } });
  }
  if (query.minRating) {
    chips.push({
      label: `${query.minRating}+ ${dict.shop.rating}`,
      next: { minRating: undefined },
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={() =>
            router.push(buildShopHref(basePath, { ...query, ...chip.next, page: 1 }), {
              scroll: false,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-line-2 bg-card px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-gold hover:text-gold"
        >
          {chip.label}
          <CloseIcon width={12} height={12} />
        </button>
      ))}
      <button
        type="button"
        onClick={() => router.push(basePath, { scroll: false })}
        className="px-2 py-1.5 text-[12px] text-faint underline-offset-4 transition-colors hover:text-fg hover:underline"
      >
        {dict.shop.clearAll}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

export function Pagination({
  basePath,
  query,
  totalPages,
}: {
  basePath: string;
  query: ShopQuery;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const current = Math.min(query.page, totalPages);
  const pages: Array<number | "gap"> = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - current) <= 1) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== "gap") {
      pages.push("gap");
    }
  }

  return (
    <nav className="mt-12 flex items-center justify-center gap-1.5" aria-label="Pagination">
      <PageLink
        href={buildShopHref(basePath, { ...query, page: current - 1 })}
        disabled={current === 1}
        label="Previous page"
      >
        <ChevronLeft width={16} height={16} className="rtl:rotate-180" />
      </PageLink>

      {pages.map((p, i) =>
        p === "gap" ? (
          <span key={`gap-${i}`} className="px-1 text-faint">
            …
          </span>
        ) : (
          <Link
            key={p}
            href={buildShopHref(basePath, { ...query, page: p })}
            scroll
            aria-current={p === current ? "page" : undefined}
            className={cx(
              "flex h-10 min-w-10 items-center justify-center rounded-full px-3",
              "font-display text-[13px] tabular-nums transition-colors",
              p === current
                ? "bg-gold text-ink"
                : "border border-line-2 text-muted hover:border-gold hover:text-gold",
            )}
          >
            {p}
          </Link>
        ),
      )}

      <PageLink
        href={buildShopHref(basePath, { ...query, page: current + 1 })}
        disabled={current === totalPages}
        label="Next page"
      >
        <ChevronRight width={16} height={16} className="rtl:rotate-180" />
      </PageLink>
    </nav>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className =
    "flex h-10 w-10 items-center justify-center rounded-full border border-line-2 text-muted transition-colors hover:border-gold hover:text-gold";
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        className={cx(className, "pointer-events-none opacity-35")}
      >
        {children}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={className}>
      {children}
    </Link>
  );
}
