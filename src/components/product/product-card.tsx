"use client";

import Link from "next/link";
import { useState } from "react";
import type { PublicProduct, RatingSummary } from "@/lib/types";
import { discountPercent, money } from "@/lib/format";
import { useLocale, useStore, useToast } from "../providers";
import { ProductImage } from "./product-art";
import { Badge, StarRating, cx } from "../ui/primitives";
import { CartIcon, CheckIcon, EyeIcon, HeartIcon } from "../ui/icons";
import { QuickView } from "./quick-view";

export function ProductCard({
  product,
  rating,
  isNew = false,
  priority = false,
  compact = false,
}: {
  product: PublicProduct;
  rating: RatingSummary;
  isNew?: boolean;
  priority?: boolean;
  compact?: boolean;
}) {
  const { locale, dict } = useLocale();
  const { addToCart, toggleWishlist, isWishlisted } = useStore();
  const toast = useToast();
  const [added, setAdded] = useState(false);
  const [quickView, setQuickView] = useState(false);

  const name = locale === "ar" ? product.nameAr || product.name : product.name;
  const blurb =
    locale === "ar"
      ? product.shortDescriptionAr || product.shortDescription
      : product.shortDescription;
  const off = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stock === "out_of_stock";
  const wishlisted = isWishlisted(product.id);

  function handleAdd() {
    if (soldOut) return;
    addToCart(product.id, 1);
    setAdded(true);
    toast.push(`${name} — ${dict.product.added}`);
    window.setTimeout(() => setAdded(false), 1800);
  }

  return (
    <>
      <article
        className={cx(
          "group relative flex flex-col overflow-hidden rounded-[14px]",
          "border border-line bg-card transition-all duration-300",
          "hover:border-line-2 hover:shadow-[0_24px_60px_-32px_rgba(0,0,0,0.9)]",
        )}
      >
        {/* --- Media --- */}
        <div className="relative aspect-square overflow-hidden bg-ink-2">
          <Link
            href={`/product/${product.slug}`}
            className="absolute inset-0 block"
            aria-label={name}
          >
            <div className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]">
              <ProductImage
                images={product.images}
                name={name}
                slug={product.slug}
                category={product.category}
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                priority={priority}
              />
            </div>
          </Link>

          {/* Badges */}
          <div className="pointer-events-none absolute start-3 top-3 flex flex-col items-start gap-1.5">
            {off !== null ? (
              <Badge tone="gold">
                {off}% {dict.common.off}
              </Badge>
            ) : null}
            {isNew ? <Badge tone="info">{dict.common.new}</Badge> : null}
            {soldOut ? <Badge tone="neutral">{dict.product.outOfStock}</Badge> : null}
          </div>

          {/* Wishlist */}
          <button
            type="button"
            onClick={() => {
              toggleWishlist(product.id);
              toast.push(
                wishlisted ? dict.product.wishlistRemove : dict.product.wishlistAdd,
                "info",
              );
            }}
            aria-pressed={wishlisted}
            aria-label={wishlisted ? dict.product.wishlistRemove : dict.product.wishlistAdd}
            className={cx(
              "absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full",
              "border backdrop-blur transition-all duration-200",
              wishlisted
                ? "border-gold/50 bg-gold/15 text-gold"
                : "border-line-2 bg-ink/70 text-muted hover:border-gold/50 hover:text-gold",
            )}
          >
            <HeartIcon filled={wishlisted} width={17} height={17} />
          </button>

          {/* Quick view — appears on hover, always reachable by keyboard */}
          {!compact ? (
            <button
              type="button"
              onClick={() => setQuickView(true)}
              className={cx(
                "absolute inset-x-3 bottom-3 flex h-9 items-center justify-center gap-2 rounded-full",
                "border border-line-2 bg-ink/80 font-display text-[11px] uppercase tracking-[0.14em] text-fg backdrop-blur",
                "opacity-0 transition-all duration-250 translate-y-2",
                "group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100",
              )}
            >
              <EyeIcon width={14} height={14} />
              {dict.product.quickView}
            </button>
          ) : null}
        </div>

        {/* --- Body --- */}
        <div className="flex flex-1 flex-col gap-2.5 p-4">
          <p className="font-display text-[10px] uppercase tracking-[0.16em] text-faint">
            {product.brand}
          </p>

          <h3 className="text-[15px] leading-snug font-medium">
            <Link
              href={`/product/${product.slug}`}
              className="transition-colors hover:text-gold"
            >
              {name}
            </Link>
          </h3>

          {!compact ? (
            <p className="line-clamp-2 text-[13px] leading-relaxed text-muted">{blurb}</p>
          ) : null}

          <div className="mt-auto flex flex-col gap-3 pt-1">
            <StarRating summary={rating} emptyLabel={dict.product.noReviews} />

            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-[17px] font-semibold text-fg">
                  {money(product.price, locale)}
                </p>
                {product.compareAtPrice ? (
                  <p className="text-[12px] text-faint line-through">
                    {money(product.compareAtPrice, locale)}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={soldOut}
                aria-label={`${dict.product.addToCart} — ${name}`}
                className={cx(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-200",
                  soldOut
                    ? "cursor-not-allowed border border-line text-faint"
                    : added
                      ? "bg-ok text-ink"
                      : "bg-gold text-ink hover:bg-gold-bright",
                )}
              >
                {added ? <CheckIcon width={17} height={17} /> : <CartIcon width={17} height={17} />}
              </button>
            </div>
          </div>
        </div>
      </article>

      {quickView ? (
        <QuickView product={product} rating={rating} onClose={() => setQuickView(false)} />
      ) : null}
    </>
  );
}
