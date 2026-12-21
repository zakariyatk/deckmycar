"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CategorySlug } from "@/lib/types";
import { CATEGORIES } from "@/data/categories";
import { useLocale } from "../providers";
import { Button, cx } from "../ui/primitives";
import { CheckIcon, CloseIcon, FilterIcon, StarIcon } from "../ui/icons";
import { buildShopHref, type ShopQuery } from "@/lib/shop-params";

interface Props {
  basePath: string;
  query: ShopQuery;
  brands: string[];
  priceBounds: { min: number; max: number };
  /** Hidden when the page already implies a category (category landing pages). */
  showCategories?: boolean;
  /** Hidden until the store actually has reviews to filter on. */
  showRating?: boolean;
  activeCount: number;
  /**
   * "sidebar" renders the desktop column; "trigger" renders the mobile
   * button and its slide-over. They are separate so a page can place each
   * where it belongs without rendering the filters twice.
   */
  mode: "sidebar" | "trigger";
}

export function FilterPanel(props: Props) {
  const { dict } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const previous = document.body.style.overflow;
    if (mobileOpen) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  if (props.mode === "sidebar") {
    return (
      <aside className="hidden w-[260px] shrink-0 lg:block">
        <FilterBody {...props} />
      </aside>
    );
  }

  return (
    <>
      {/* Mobile trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="flex h-11 items-center gap-2 rounded-full border border-line-2 px-4 font-display text-[11px] uppercase tracking-[0.12em] text-fg transition-colors hover:border-gold hover:text-gold lg:hidden"
      >
        <FilterIcon width={16} height={16} />
        {dict.shop.filters}
        {props.activeCount > 0 ? (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[10px] font-bold text-ink">
            {props.activeCount}
          </span>
        ) : null}
      </button>

      {/* Mobile sheet */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-[120] lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in bg-ink/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label={dict.nav.close}
            tabIndex={-1}
          />
          <div className="animate-fade-in absolute inset-y-0 end-0 flex w-[88%] max-w-sm flex-col border-s border-line-2 bg-ink-2">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <p className="font-display text-sm uppercase tracking-[0.12em]">
                {dict.shop.filters}
              </p>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={dict.nav.close}
                className="flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:text-fg"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <FilterBody {...props} onNavigate={() => setMobileOpen(false)} />
            </div>
            <div className="border-t border-line p-4">
              <Button className="w-full" onClick={() => setMobileOpen(false)}>
                {dict.shop.apply}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------------ */

function FilterBody({
  basePath,
  query,
  brands,
  priceBounds,
  showCategories = true,
  showRating = false,
  activeCount,
  onNavigate,
}: Props & { onNavigate?: () => void }) {
  const { locale, dict } = useLocale();
  const router = useRouter();

  const [minPrice, setMinPrice] = useState(
    query.minPrice !== undefined ? String(query.minPrice) : "",
  );
  const [maxPrice, setMaxPrice] = useState(
    query.maxPrice !== undefined ? String(query.maxPrice) : "",
  );

  // Keep the inputs in step when the URL changes from elsewhere (a cleared
  // filter chip, the back button). Adjusting state during render is React's
  // own pattern for this: it re-renders before painting, where an effect
  // would paint the stale value first and then correct it.
  const urlPrice = `${query.minPrice ?? ""}|${query.maxPrice ?? ""}`;
  const [lastUrlPrice, setLastUrlPrice] = useState(urlPrice);
  if (lastUrlPrice !== urlPrice) {
    setLastUrlPrice(urlPrice);
    setMinPrice(query.minPrice !== undefined ? String(query.minPrice) : "");
    setMaxPrice(query.maxPrice !== undefined ? String(query.maxPrice) : "");
  }

  function go(next: Partial<ShopQuery>) {
    // Any filter change returns to page 1; staying on page 4 of a smaller
    // result set is the classic way to land on an empty grid.
    router.push(buildShopHref(basePath, { ...query, ...next, page: 1 }), {
      scroll: false,
    });
    onNavigate?.();
  }

  function toggleCategory(slug: CategorySlug) {
    const current = new Set(query.categories ?? []);
    if (current.has(slug)) current.delete(slug);
    else current.add(slug);
    go({ categories: Array.from(current) });
  }

  function toggleBrand(brand: string) {
    const current = new Set(query.brands ?? []);
    if (current.has(brand)) current.delete(brand);
    else current.add(brand);
    go({ brands: Array.from(current) });
  }

  function applyPrice(e: React.FormEvent) {
    e.preventDefault();
    const min = minPrice.trim() === "" ? undefined : Number(minPrice);
    const max = maxPrice.trim() === "" ? undefined : Number(maxPrice);
    go({
      minPrice: Number.isFinite(min) ? min : undefined,
      maxPrice: Number.isFinite(max) ? max : undefined,
    });
  }

  return (
    <div className="space-y-7">
      {activeCount > 0 ? (
        <button
          type="button"
          onClick={() => {
            router.push(basePath, { scroll: false });
            onNavigate?.();
          }}
          className="flex w-full items-center justify-between rounded-xl border border-line-2 px-4 py-2.5 text-[12.5px] text-muted transition-colors hover:border-bad/40 hover:text-bad"
        >
          {dict.shop.clearAll}
          <CloseIcon width={14} height={14} />
        </button>
      ) : null}

      {showCategories ? (
        <Group title={dict.shop.category}>
          {CATEGORIES.map((c) => (
            <CheckRow
              key={c.slug}
              label={locale === "ar" ? c.nameAr : c.name}
              checked={(query.categories ?? []).includes(c.slug)}
              onChange={() => toggleCategory(c.slug)}
            />
          ))}
        </Group>
      ) : null}

      <Group title={dict.shop.priceRange}>
        <form onSubmit={applyPrice} className="space-y-2.5">
          <div className="flex items-center gap-2">
            <NumberField
              label={dict.shop.min}
              value={minPrice}
              onChange={setMinPrice}
              placeholder={String(priceBounds.min)}
            />
            <span className="text-faint">–</span>
            <NumberField
              label={dict.shop.max}
              value={maxPrice}
              onChange={setMaxPrice}
              placeholder={String(priceBounds.max)}
            />
          </div>
          <button
            type="submit"
            className="h-9 w-full rounded-lg border border-line-2 font-display text-[11px] uppercase tracking-[0.12em] text-muted transition-colors hover:border-gold hover:text-gold"
          >
            {dict.shop.apply}
          </button>
        </form>
      </Group>

      {brands.length > 1 ? (
        <Group title={dict.shop.brand}>
          {brands.map((b) => (
            <CheckRow
              key={b}
              label={b}
              checked={(query.brands ?? []).includes(b)}
              onChange={() => toggleBrand(b)}
            />
          ))}
        </Group>
      ) : null}

      <Group title={dict.shop.availability}>
        <CheckRow
          label={dict.shop.inStockOnly}
          checked={Boolean(query.inStockOnly)}
          onChange={() => go({ inStockOnly: !query.inStockOnly })}
        />
      </Group>

      <Group title={dict.shop.tags}>
        <CheckRow
          label={dict.shop.newArrivalsOnly}
          checked={Boolean(query.newArrivalsOnly)}
          onChange={() => go({ newArrivalsOnly: !query.newArrivalsOnly })}
        />
        <CheckRow
          label={dict.shop.bestSellersOnly}
          checked={Boolean(query.bestSellersOnly)}
          onChange={() => go({ bestSellersOnly: !query.bestSellersOnly })}
        />
      </Group>

      {/* Hidden while the store has no reviews — a rating filter that can only
          ever return nothing is worse than no filter at all. */}
      {showRating ? (
        <Group title={dict.shop.rating}>
          {[4, 3, 2].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => go({ minRating: query.minRating === r ? undefined : r })}
              className={cx(
                "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] transition-colors",
                query.minRating === r ? "bg-card text-gold" : "text-muted hover:text-fg",
              )}
            >
              <span className="inline-flex text-gold">
                {[0, 1, 2, 3, 4].map((i) => (
                  <StarIcon key={i} width={13} height={13} fillLevel={i < r ? 1 : 0} />
                ))}
              </span>
              {dict.shop.starsAndUp}
            </button>
          ))}
        </Group>
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 font-display text-[10.5px] uppercase tracking-[0.18em] text-fg">
        {title}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-card">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cx(
          "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-all",
          checked ? "border-gold bg-gold text-ink" : "border-line-2 text-transparent",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-gold peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ink",
        )}
      >
        <CheckIcon width={12} height={12} strokeWidth={3} />
      </span>
      <span className={cx("text-[13.5px]", checked ? "text-fg" : "text-muted")}>
        {label}
      </span>
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex-1">
      <span className="sr-only">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="no-spinner h-9 w-full rounded-lg border border-line-2 bg-ink-2 px-3 text-[13px] text-fg placeholder:text-faint focus:border-gold focus:outline-none"
      />
    </label>
  );
}
