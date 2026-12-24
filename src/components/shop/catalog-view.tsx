import Link from "next/link";
import type { PublicProduct } from "@/lib/types";
import {
  cataloguePriceBounds,
  filterProducts,
  ratingsFor,
  sortProducts,
} from "@/lib/catalog";
import { totalReviewCount } from "@/lib/reviews";
import { PER_PAGE, activeFilterCount, type ShopQuery } from "@/lib/shop-params";
import { dictionary, type Locale } from "@/lib/i18n/dictionary";

import { ProductGrid } from "../product/product-grid";
import { FilterPanel } from "./filter-panel";
import { ActiveFilterChips, Pagination, SortSelect } from "./shop-controls";
import { EmptyState, buttonClass } from "../ui/primitives";
import { BoxIcon, ChevronRight } from "../ui/icons";

export interface Crumb {
  name: string;
  path: string;
}

/**
 * Shared catalogue layout used by /shop, category landings, new arrivals,
 * best sellers and search. Filtering and sorting run on the server from the
 * URL, so results are consistent, shareable and crawlable.
 */
export async function CatalogView({
  locale,
  basePath,
  query,
  source,
  title,
  subtitle,
  eyebrow,
  crumbs,
  showCategoryFilter = true,
}: {
  locale: Locale;
  basePath: string;
  query: ShopQuery;
  /** The product set this page draws from, before URL filters are applied. */
  source: PublicProduct[];
  title: string;
  subtitle?: string;
  eyebrow?: string;
  crumbs: Crumb[];
  showCategoryFilter?: boolean;
}) {
  const dict = dictionary[locale];

  const filtered = filterProducts(source, query);
  const sorted = sortProducts(filtered, query.sort);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PER_PAGE));
  const page = Math.min(query.page, totalPages);
  const pageItems = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const ratings = ratingsFor(pageItems);

  // Only offer brands that exist in this page's source set.
  const brandsHere = Array.from(new Set(source.map((p) => p.brand))).sort();
  const priceBounds = await cataloguePriceBounds();

  const count = activeFilterCount(query);
  const firstShown = sorted.length === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const lastShown = Math.min(page * PER_PAGE, sorted.length);

  return (
    <div className="shell py-8 lg:py-12">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex flex-wrap items-center gap-1.5 text-[12px] text-faint">
          {crumbs.map((c, i) => (
            <li key={c.path} className="flex items-center gap-1.5">
              {i > 0 ? (
                <ChevronRight width={12} height={12} className="rtl:rotate-180" />
              ) : null}
              {i === crumbs.length - 1 ? (
                <span className="text-muted">{c.name}</span>
              ) : (
                <Link href={c.path} className="transition-colors hover:text-gold">
                  {c.name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      {/* Header */}
      <header className="mb-8 max-w-3xl">
        {eyebrow ? <p className="eyebrow mb-3">{eyebrow}</p> : null}
        <h1 className="text-[clamp(1.75rem,4vw,2.75rem)]">{title}</h1>
        {subtitle ? (
          <p className="mt-3 text-[15px] leading-relaxed text-muted">{subtitle}</p>
        ) : null}
      </header>

      <div className="flex gap-10">
        <FilterPanel
          mode="sidebar"
          basePath={basePath}
          query={query}
          brands={brandsHere}
          priceBounds={priceBounds}
          showCategories={showCategoryFilter}
          showRating={totalReviewCount() > 0}
          activeCount={count}
        />

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <FilterPanel
                mode="trigger"
                basePath={basePath}
                query={query}
                brands={brandsHere}
                priceBounds={priceBounds}
                showCategories={showCategoryFilter}
                showRating={totalReviewCount() > 0}
                activeCount={count}
              />
              <p className="text-[12.5px] text-faint">
                {sorted.length === 0
                  ? `0 ${dict.shop.products}`
                  : `${dict.shop.showing} ${firstShown}–${lastShown} ${dict.shop.of} ${sorted.length} ${sorted.length === 1 ? dict.shop.productSingular : dict.shop.products}`}
              </p>
            </div>
            <SortSelect basePath={basePath} query={query} />
          </div>

          {count > 0 ? (
            <div className="mb-6">
              <ActiveFilterChips basePath={basePath} query={query} />
            </div>
          ) : null}

          {pageItems.length === 0 ? (
            // An empty category and a filter that excluded everything are
            // different problems. Offering "Clear all" to someone who set no
            // filters sends them round the same empty page again.
            <EmptyState
              icon={<BoxIcon width={22} height={22} />}
              title={source.length === 0 ? dict.shop.emptyCategory : dict.shop.noResults}
              body={source.length === 0 ? dict.shop.emptyCategoryBody : dict.shop.noResultsBody}
              action={
                source.length === 0 ? (
                  <Link href="/shop" className={buttonClass("secondary", "md")}>
                    {dict.nav.shopAll}
                  </Link>
                ) : (
                  <Link href={basePath} className={buttonClass("secondary", "md")}>
                    {dict.shop.clearAll}
                  </Link>
                )
              }
            />
          ) : (
            <>
              <ProductGrid products={pageItems} ratings={ratings} columns={3} priorityCount={3} />
              <Pagination basePath={basePath} query={query} totalPages={totalPages} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
