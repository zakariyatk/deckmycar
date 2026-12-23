import "server-only";

import type { CategorySlug } from "./types";
import type { SortKey } from "./catalog";
import { CATEGORIES } from "@/data/categories";
import { catalogueBrands, cataloguePriceBounds } from "./catalog";
import { SORT_KEYS, type ShopQuery } from "./shop-params";

/* =========================================================================
   Shop URL parsing — server only
   -------------------------------------------------------------------------
   Validating a query string means comparing it with the real catalogue, and
   the catalogue records carry supplier costs and SKUs. Keeping the parser
   here, behind `server-only`, means a client component importing the URL
   helpers can never drag that data into the browser bundle.
   ========================================================================= */

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function list(value: string | string[] | undefined): string[] {
  const raw = Array.isArray(value) ? value : value ? [value] : [];
  return raw
    .flatMap((v) => v.split(","))
    .map((v) => v.trim())
    .filter(Boolean);
}

const VALID_CATEGORIES = new Set(CATEGORIES.map((c) => c.slug));


export async function parseShopQuery(params: RawParams): Promise<ShopQuery> {
  const categories = list(params.category).filter((c) =>
    VALID_CATEGORIES.has(c as CategorySlug),
  ) as CategorySlug[];

  const [bounds, knownBrands] = await Promise.all([
    cataloguePriceBounds(),
    catalogueBrands(),
  ]);
  const validBrands = new Set(knownBrands);
  const brands = list(params.brand).filter((b) => validBrands.has(b));

  const minRaw = Number(first(params.min));
  const maxRaw = Number(first(params.max));
  const minPrice =
    Number.isFinite(minRaw) && minRaw > bounds.min ? Math.floor(minRaw) : undefined;
  const maxPrice =
    Number.isFinite(maxRaw) && maxRaw > 0 && maxRaw < bounds.max
      ? Math.ceil(maxRaw)
      : undefined;

  const tags = list(params.tag);
  const ratingRaw = Number(first(params.rating));

  const sortRaw = first(params.sort) as SortKey | undefined;
  const sort: SortKey = sortRaw && SORT_KEYS.includes(sortRaw) ? sortRaw : "featured";

  const pageRaw = Number(first(params.page));
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;

  return {
    categories: categories.length ? categories : undefined,
    brands: brands.length ? brands : undefined,
    minPrice,
    // Guard against min > max, which would otherwise silently return nothing.
    maxPrice:
      maxPrice !== undefined && minPrice !== undefined && maxPrice < minPrice
        ? undefined
        : maxPrice,
    inStockOnly: first(params.stock) === "in",
    newArrivalsOnly: tags.includes("new"),
    bestSellersOnly: tags.includes("best"),
    minRating: ratingRaw >= 1 && ratingRaw <= 5 ? Math.floor(ratingRaw) : undefined,
    query: first(params.q)?.slice(0, 80) || undefined,
    sort,
    page,
  };
}
