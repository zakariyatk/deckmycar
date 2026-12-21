"use client";

import { useEffect, useState } from "react";
import type { PricedCartLine, PublicProduct } from "@/lib/types";
import { priceLines } from "@/lib/cart-math";
import { useStore } from "../providers";
import { appPath } from "@/lib/base-path";

/* Stable empty values: a new [] each render would defeat memoisation. */
const EMPTY_PRODUCTS: Record<string, PublicProduct> = {};

/**
 * Joins the cart's stored ids to live product records.
 *
 * Prices always come from the server, never from localStorage, so a stale or
 * edited cart cannot carry an old price into the checkout.
 */
export function useCartProducts(): {
  lines: PricedCartLine[];
  loading: boolean;
} {
  const { cart, ready, removeFromCart } = useStore();
  // The lookup is stored with the cart signature it answers, so "which
  // products" and "are we still waiting" are both derived during render
  // instead of being reset from inside the effect.
  const [lookup, setLookup] = useState<{
    for: string;
    products: Record<string, PublicProduct>;
  }>({ for: "", products: EMPTY_PRODUCTS });

  const ids = cart.map((l) => l.productId);
  const key = ids.slice().sort().join(",");
  const empty = ids.length === 0;

  const products = lookup.for === key ? lookup.products : EMPTY_PRODUCTS;
  const loading = !ready || (!empty && lookup.for !== key);

  useEffect(() => {
    if (!ready || empty) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(appPath(`/api/products?ids=${encodeURIComponent(key)}`), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("lookup failed");
        const body = (await res.json()) as { products: PublicProduct[] };
        const map: Record<string, PublicProduct> = {};
        for (const p of body.products) map[p.id] = p;
        setLookup({ for: key, products: map });

        // Drop anything that has been delisted since it was added.
        for (const id of key.split(",")) {
          if (id && !map[id]) removeFromCart(id);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setLookup({ for: key, products: EMPTY_PRODUCTS });
        }
      }
    })();
    return () => controller.abort();
  }, [key, ready, empty, removeFromCart]);

  return {
    lines: priceLines(cart, (id) => products[id]),
    loading: loading && !empty,
  };
}
