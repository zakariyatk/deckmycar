import "server-only";

import {
  catalogueById,
  catalogueBySlug,
  catalogueSource,
} from "./catalog-store";
import type {
  CategorySlug,
  Product,
  PublicProduct,
  RatingSummary,
} from "./types";
import { getRatingSummary } from "./reviews";


/* =========================================================================
   Catalogue access
   -------------------------------------------------------------------------
   `toPublic` is the single gate between internal product records and
   anything sent to the browser. Supplier name, SKU, cost and URL are
   stripped here, so a client component can never leak them.
   ========================================================================= */

export function toPublic(product: Product): PublicProduct {
  const { supplier: _supplier, ...rest } = product;
  void _supplier;
  return rest;
}

export async function allProducts(): Promise<PublicProduct[]> {
  return (await catalogueSource()).map(toPublic);
}

/** Internal record including supplier data. Server-side use only. */
export async function internalProductById(id: string): Promise<Product | undefined> {
  return catalogueById(id);
}

export async function internalProducts(): Promise<Product[]> {
  return catalogueSource();
}

export async function productBySlug(slug: string): Promise<PublicProduct | undefined> {
  const p = await catalogueBySlug(slug);
  return p ? toPublic(p) : undefined;
}

export async function productById(id: string): Promise<PublicProduct | undefined> {
  const p = await catalogueById(id);
  return p ? toPublic(p) : undefined;
}

export async function productsByIds(ids: string[]): Promise<PublicProduct[]> {
  const found = await Promise.all(ids.map((id) => catalogueById(id)));
  return found.filter((p): p is Product => Boolean(p)).map(toPublic);
}

/**
 * Brands currently in the catalogue. Computed from the live list rather than
 * the seed, so a brand that arrives with an import is filterable at once.
 */
export async function catalogueBrands(): Promise<string[]> {
  return Array.from(new Set((await catalogueSource()).map((p) => p.brand))).sort();
}

/** Price range across the live catalogue, used to bound the price filter. */
export async function cataloguePriceBounds(): Promise<{ min: number; max: number }> {
  const prices = (await catalogueSource()).map((p) => p.price);
  if (prices.length === 0) return { min: 0, max: 0 };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/* --- Merchandising slices ------------------------------------------------ */

/** Admin-curated featured products. */
export async function featuredProducts(limit = 8): Promise<PublicProduct[]> {
  return (await allProducts()).filter((p) => p.featured).slice(0, limit);
}

/**
 * Admin-curated best sellers. Ordered by genuine units sold where sales exist,
 * falling back to the admin's manual ordering while the store is new.
 */
export async function bestSellers(limit = 10): Promise<PublicProduct[]> {
  return (await allProducts())
    .filter((p) => p.bestSeller)
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, limit);
}

export async function newArrivals(limit = 8): Promise<PublicProduct[]> {
  return (await allProducts())
    .slice()
    .sort((a, b) => Date.parse(b.listedAt) - Date.parse(a.listedAt))
    .slice(0, limit);
}

/** Products listed within the last `days`. Drives the "New" badge. */
export function isNewArrival(product: PublicProduct, days = 30): boolean {
  const age = Date.now() - Date.parse(product.listedAt);
  return age <= days * 24 * 60 * 60 * 1000;
}

export async function productsInCategory(
  category: CategorySlug,
  limit?: number,
): Promise<PublicProduct[]> {
  const list = (await allProducts()).filter((p) => p.category === category);
  return typeof limit === "number" ? list.slice(0, limit) : list;
}

/**
 * Related products: same category first, then same brand, excluding the
 * product itself. Deliberately simple and deterministic.
 */
export async function relatedProducts(
  product: PublicProduct,
  limit = 4,
): Promise<PublicProduct[]> {
  const all = await allProducts();
  const sameCategory = all.filter(
    (p) => p.id !== product.id && p.category === product.category,
  );
  const sameBrand = all.filter(
    (p) =>
      p.id !== product.id &&
      p.category !== product.category &&
      p.brand === product.brand,
  );
  const seen = new Set<string>();
  const out: PublicProduct[] = [];
  for (const p of [...sameCategory, ...sameBrand]) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

/* --- Filtering and sorting ---------------------------------------------- */

export type SortKey =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "newest"
  | "best-selling";

export interface CatalogFilters {
  categories?: CategorySlug[];
  brands?: string[];
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  newArrivalsOnly?: boolean;
  bestSellersOnly?: boolean;
  /** Minimum average customer rating, 1-5. Products with no reviews are
   *  excluded when this is set, because we don't assume an unrated product
   *  meets a rating floor. */
  minRating?: number;
  query?: string;
}

function matchesQuery(p: PublicProduct, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    p.name,
    p.nameAr,
    p.brand,
    p.category.replace(/-/g, " "),
    p.shortDescription,
    p.description,
    ...p.features,
  ]
    .join(" ")
    .toLowerCase();
  // Every whitespace-separated term must appear somewhere.
  return needle.split(/\s+/).every((term) => haystack.includes(term));
}

export function filterProducts(
  products: PublicProduct[],
  filters: CatalogFilters,
): PublicProduct[] {
  return products.filter((p) => {
    if (filters.categories?.length && !filters.categories.includes(p.category)) {
      return false;
    }
    if (filters.brands?.length && !filters.brands.includes(p.brand)) return false;
    if (typeof filters.minPrice === "number" && p.price < filters.minPrice) return false;
    if (typeof filters.maxPrice === "number" && p.price > filters.maxPrice) return false;
    if (filters.inStockOnly && p.stock === "out_of_stock") return false;
    if (filters.newArrivalsOnly && !isNewArrival(p)) return false;
    if (filters.bestSellersOnly && !p.bestSeller) return false;
    if (typeof filters.minRating === "number" && filters.minRating > 0) {
      const summary = getRatingSummary(p.id);
      if (summary.average === null || summary.average < filters.minRating) return false;
    }
    if (filters.query && !matchesQuery(p, filters.query)) return false;
    return true;
  });
}

export function sortProducts(products: PublicProduct[], sort: SortKey): PublicProduct[] {
  const list = products.slice();
  switch (sort) {
    case "price-asc":
      return list.sort((a, b) => a.price - b.price);
    case "price-desc":
      return list.sort((a, b) => b.price - a.price);
    case "newest":
      return list.sort((a, b) => Date.parse(b.listedAt) - Date.parse(a.listedAt));
    case "best-selling":
      return list.sort(
        (a, b) =>
          b.unitsSold - a.unitsSold ||
          Number(b.bestSeller) - Number(a.bestSeller) ||
          a.name.localeCompare(b.name),
      );
    case "featured":
    default:
      return list.sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          Number(b.bestSeller) - Number(a.bestSeller) ||
          Date.parse(b.listedAt) - Date.parse(a.listedAt),
      );
  }
}

/* --- Search -------------------------------------------------------------- */

export interface SearchSuggestion {
  kind: "product" | "category" | "brand";
  label: string;
  href: string;
  meta?: string;
}

export async function searchProducts(
  query: string,
  limit = 24,
): Promise<PublicProduct[]> {
  if (!query.trim()) return [];
  const scored = (await allProducts())
    .filter((p) => matchesQuery(p, query))
    .map((p) => {
      const q = query.trim().toLowerCase();
      // Name matches rank above description-only matches.
      let score = 0;
      if (p.name.toLowerCase().startsWith(q)) score += 100;
      else if (p.name.toLowerCase().includes(q)) score += 60;
      if (p.brand.toLowerCase().includes(q)) score += 30;
      if (p.featured) score += 5;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name));
  return scored.slice(0, limit).map((s) => s.p);
}

/** Product rating summaries, keyed by product id, for list rendering. */
export function ratingsFor(products: PublicProduct[]): Record<string, RatingSummary> {
  const out: Record<string, RatingSummary> = {};
  for (const p of products) out[p.id] = getRatingSummary(p.id);
  return out;
}
