"use client";

import { useEffect, useState } from "react";
import type { PublicProduct, RatingSummary } from "@/lib/types";
import { useLocale, useStore } from "../providers";
import { ProductCarousel } from "./product-carousel";
import { SectionHeading } from "../ui/primitives";
import { appPath } from "@/lib/base-path";

/* Stable empty values: a new [] each render would defeat memoisation. */
const NO_PRODUCTS: PublicProduct[] = [];
const NO_RATINGS: Record<string, RatingSummary> = {};

/**
 * Recently viewed rail. Reads ids from localStorage and fetches the products
 * on demand, so the whole catalogue isn't shipped to every page just in case.
 */
export function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const { dict } = useLocale();
  const { recentlyViewed, ready } = useStore();
  const [result, setResult] = useState<{
    for: string;
    products: PublicProduct[];
    ratings: Record<string, RatingSummary>;
  }>({ for: "", products: NO_PRODUCTS, ratings: NO_RATINGS });

  const ids = recentlyViewed.filter((id) => id !== excludeId);
  const key = ids.join(",");

  // Derived, so a changed list never renders last visit's products and the
  // effect never has to reset state synchronously.
  const products = result.for === key ? result.products : NO_PRODUCTS;
  const ratings = result.for === key ? result.ratings : NO_RATINGS;

  useEffect(() => {
    if (!ready || key === "") return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(appPath(`/api/products?ids=${encodeURIComponent(key)}`), {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const body = (await res.json()) as {
          products: PublicProduct[];
          ratings: Record<string, RatingSummary>;
        };
        setResult({ for: key, products: body.products, ratings: body.ratings });
      } catch {
        // A failed fetch just means no rail; nothing else on the page breaks.
      }
    })();
    return () => controller.abort();
  }, [key, ready]);

  if (products.length < 2) return null;

  return (
    <section className="shell py-16">
      <SectionHeading title={dict.sections.recentlyViewed} />
      <ProductCarousel products={products} ratings={ratings} />
    </section>
  );
}
