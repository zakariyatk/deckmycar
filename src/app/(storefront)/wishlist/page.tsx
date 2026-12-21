"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale, useStore, useToast } from "@/components/providers";
import { ProductImage } from "@/components/product/product-art";
import { EmptyState, Skeleton, buttonClass } from "@/components/ui/primitives";
import { CartIcon, HeartIcon, TrashIcon } from "@/components/ui/icons";
import { money } from "@/lib/format";
import type { PublicProduct } from "@/lib/types";
import { appPath } from "@/lib/base-path";

/* Stable empty values: a new [] each render would defeat memoisation. */
const NO_PRODUCTS: PublicProduct[] = [];

export default function WishlistPage() {
  const { locale, dict } = useLocale();
  const { wishlist, ready, toggleWishlist, addToCart } = useStore();
  const toast = useToast();
  const [result, setResult] = useState<{ for: string; products: PublicProduct[] }>({
    for: "",
    products: NO_PRODUCTS,
  });

  const key = wishlist.join(",");
  const empty = wishlist.length === 0;

  const products = result.for === key ? result.products : NO_PRODUCTS;
  const loading = !ready || (!empty && result.for !== key);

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
        setResult({ for: key, products: body.products });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResult({ for: key, products: NO_PRODUCTS });
        }
      }
    })();
    return () => controller.abort();
  }, [key, ready, empty]);

  if (!ready || loading) {
    return (
      <div className="shell py-12">
        <Skeleton className="mb-8 h-10 w-48" />
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="shell py-10 lg:py-14">
      <header className="mb-8 flex flex-wrap items-baseline gap-3">
        <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">{dict.wishlist.title}</h1>
        {products.length > 0 ? (
          <span className="text-[14px] text-faint">
            {products.length} {products.length === 1 ? dict.cart.item : dict.cart.items}
          </span>
        ) : null}
      </header>

      {products.length === 0 ? (
        <EmptyState
          icon={<HeartIcon width={22} height={22} />}
          title={dict.wishlist.empty}
          body={dict.wishlist.emptyBody}
          action={
            <Link href="/shop" className={buttonClass("primary", "md")}>
              {dict.cart.continueShopping}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3.5">
          {products.map((product) => {
            const name = locale === "ar" ? product.nameAr || product.name : product.name;
            const soldOut = product.stock === "out_of_stock";
            return (
              <li
                key={product.id}
                className="flex gap-4 rounded-[14px] border border-line bg-card p-3.5 sm:p-4"
              >
                <Link
                  href={`/product/${product.slug}`}
                  className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[10px] bg-ink-2"
                >
                  <ProductImage
                    images={product.images}
                    name={name}
                    slug={product.slug}
                    category={product.category}
                    sizes="96px"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-[10px] uppercase tracking-[0.15em] text-faint">
                        {product.brand}
                      </p>
                      <h2 className="mt-1 text-[14.5px] leading-snug">
                        <Link
                          href={`/product/${product.slug}`}
                          className="transition-colors hover:text-gold"
                        >
                          {name}
                        </Link>
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label={`${dict.product.wishlistRemove} — ${name}`}
                      className="shrink-0 text-faint transition-colors hover:text-bad"
                    >
                      <TrashIcon width={17} height={17} />
                    </button>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <p className="font-display text-[15px] font-semibold">
                      {money(product.price, locale)}
                    </p>
                    <button
                      type="button"
                      disabled={soldOut}
                      onClick={() => {
                        addToCart(product.id, 1);
                        toggleWishlist(product.id);
                        toast.push(`${name} — ${dict.product.added}`);
                      }}
                      className="inline-flex h-9 items-center gap-2 rounded-full bg-gold px-4 font-display text-[10.5px] uppercase tracking-[0.12em] text-ink transition-colors hover:bg-gold-bright disabled:pointer-events-none disabled:opacity-45"
                    >
                      <CartIcon width={15} height={15} />
                      {soldOut ? dict.product.outOfStock : dict.wishlist.moveToCart}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
