import { NextResponse } from "next/server";
import { catalogueBrands, searchProducts } from "@/lib/catalog";

import { CATEGORIES } from "@/data/categories";

/**
 * Search suggestions for the header overlay.
 *
 * Read-only and built from the in-process catalogue, so it costs nothing to
 * call on each keystroke beyond the debounce the client already applies.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);
  const locale = searchParams.get("locale") === "ar" ? "ar" : "en";

  if (q.length < 2) {
    return NextResponse.json({ products: [], categories: [], brands: [] });
  }

  const needle = q.toLowerCase();

  const products = (await searchProducts(q, 6)).map((p) => ({
    slug: p.slug,
    name: locale === "ar" ? p.nameAr || p.name : p.name,
    brand: p.brand,
    price: p.price,
    category: p.category,
  }));

  const categories = CATEGORIES.filter(
    (c) =>
      c.name.toLowerCase().includes(needle) ||
      c.nameAr.includes(q) ||
      c.slug.includes(needle),
  )
    .slice(0, 3)
    .map((c) => ({ slug: c.slug, name: locale === "ar" ? c.nameAr : c.name }));

  const brands = (await catalogueBrands())
    .filter((b) => b.toLowerCase().includes(needle))
    .slice(0, 3);

  return NextResponse.json(
    { products, categories, brands },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}
