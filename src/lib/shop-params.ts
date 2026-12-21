import type { CatalogFilters, SortKey } from "./catalog";

/* =========================================================================
   Shop URL contract — client-safe half
   -------------------------------------------------------------------------
   Filters live in the query string, not in component state, so a filtered
   view can be shared, bookmarked, reloaded and indexed.

   This module must never import @/data/products. Client components (the
   filter panel, the sort control) import it, so anything it pulls in is
   shipped to the browser — and the product seed records carry supplier
   names, SKUs, URLs and landed costs. Parsing, which does need the real
   catalogue to validate against, lives in ./shop-query and is server-only.
   ========================================================================= */

export const SORT_KEYS: SortKey[] = [
  "featured",
  "price-asc",
  "price-desc",
  "newest",
  "best-selling",
];

export const PER_PAGE = 12;

export interface ShopQuery extends CatalogFilters {
  sort: SortKey;
  page: number;
}

/** Rebuilds a query string from a filter state. Empty values are omitted. */
export function buildShopHref(
  base: string,
  query: Partial<ShopQuery> & { tagNew?: boolean; tagBest?: boolean },
): string {
  const sp = new URLSearchParams();

  if (query.categories?.length) sp.set("category", query.categories.join(","));
  if (query.brands?.length) sp.set("brand", query.brands.join(","));
  if (query.minPrice !== undefined) sp.set("min", String(query.minPrice));
  if (query.maxPrice !== undefined) sp.set("max", String(query.maxPrice));
  if (query.inStockOnly) sp.set("stock", "in");

  const tags: string[] = [];
  if (query.newArrivalsOnly) tags.push("new");
  if (query.bestSellersOnly) tags.push("best");
  if (tags.length) sp.set("tag", tags.join(","));

  if (query.minRating) sp.set("rating", String(query.minRating));
  if (query.query) sp.set("q", query.query);
  if (query.sort && query.sort !== "featured") sp.set("sort", query.sort);
  if (query.page && query.page > 1) sp.set("page", String(query.page));

  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

export function activeFilterCount(query: ShopQuery): number {
  let n = 0;
  if (query.categories?.length) n += query.categories.length;
  if (query.brands?.length) n += query.brands.length;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) n += 1;
  if (query.inStockOnly) n += 1;
  if (query.newArrivalsOnly) n += 1;
  if (query.bestSellersOnly) n += 1;
  if (query.minRating) n += 1;
  return n;
}
