"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicProduct, RatingSummary } from "@/lib/types";
import { discountPercent, money } from "@/lib/format";
import { useLocale, useStore, useToast } from "../providers";
import { ProductImage } from "./product-art";
import { Badge, Button, StarRating, StockPill, cx } from "../ui/primitives";
import { CloseIcon, MinusIcon, PlusIcon } from "../ui/icons";
import { categoryName } from "@/data/categories";

export function QuickView({
  product,
  rating,
  onClose,
}: {
  product: PublicProduct;
  rating: RatingSummary;
  onClose: () => void;
}) {
  const { locale, dict } = useLocale();
  const { addToCart } = useStore();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const name = locale === "ar" ? product.nameAr || product.name : product.name;
  const off = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stock === "out_of_stock";

  // Close on Escape, lock background scroll, and move focus into the dialog.
  useEffect(() => {
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={name}
    >
      <button
        type="button"
        className="absolute inset-0 animate-fade-in bg-ink/80 backdrop-blur-sm"
        onClick={onClose}
        aria-label={dict.nav.close}
        tabIndex={-1}
      />

      <div
        ref={panelRef}
        className="animate-fade-up relative w-full max-w-3xl overflow-hidden rounded-t-2xl border border-line-2 bg-card shadow-[0_40px_120px_-40px_rgba(0,0,0,1)] sm:rounded-2xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={dict.nav.close}
          className="absolute end-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-line-2 bg-ink/70 text-muted backdrop-blur transition-colors hover:text-fg"
        >
          <CloseIcon width={17} height={17} />
        </button>

        <div className="grid max-h-[86vh] overflow-y-auto sm:max-h-none sm:grid-cols-2">
          <div className="relative aspect-square bg-ink-2">
            <ProductImage
              images={product.images}
              name={name}
              slug={product.slug}
              category={product.category}
              sizes="(max-width: 640px) 100vw, 380px"
            />
            {off !== null ? (
              <div className="absolute start-3 top-3">
                <Badge tone="gold">
                  {off}% {dict.common.off}
                </Badge>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-4 p-6">
            <div>
              <p className="font-display text-[10px] uppercase tracking-[0.16em] text-faint">
                {product.brand} · {categoryName(product.category, locale)}
              </p>
              <h2 className="mt-2 text-xl leading-snug">{name}</h2>
            </div>

            <StarRating summary={rating} emptyLabel={dict.product.noReviews} />

            <div className="flex items-baseline gap-3">
              <span className="font-display text-2xl font-semibold">
                {money(product.price, locale)}
              </span>
              {product.compareAtPrice ? (
                <span className="text-sm text-faint line-through">
                  {money(product.compareAtPrice, locale)}
                </span>
              ) : null}
            </div>

            <StockPill
              stock={product.stock}
              labels={{
                inStock: dict.product.inStock,
                lowStock: dict.product.lowStock,
                outOfStock: dict.product.outOfStock,
                preorder: dict.product.preorder,
              }}
            />

            <p className="text-[13px] leading-relaxed text-muted">
              {locale === "ar"
                ? product.shortDescriptionAr || product.shortDescription
                : product.shortDescription}
            </p>

            {/* Quantity */}
            <div className="flex items-center gap-3">
              <span className="text-[13px] text-muted">{dict.product.quantity}</span>
              <div className="flex items-center rounded-full border border-line-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-fg"
                  aria-label="Decrease quantity"
                >
                  <MinusIcon width={15} height={15} />
                </button>
                <span className="w-9 text-center font-display text-sm tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(99, q + 1))}
                  className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-fg"
                  aria-label="Increase quantity"
                >
                  <PlusIcon width={15} height={15} />
                </button>
              </div>
            </div>

            <div className="mt-auto flex flex-col gap-2.5 pt-2">
              <Button
                onClick={() => {
                  addToCart(product.id, qty);
                  toast.push(`${name} — ${dict.product.added}`);
                  onClose();
                }}
                disabled={soldOut}
                className="w-full"
              >
                {soldOut ? dict.product.outOfStock : dict.product.addToCart}
              </Button>
              <Link
                href={`/product/${product.slug}`}
                className={cx(
                  "flex h-10 items-center justify-center rounded-full border border-line-2",
                  "font-display text-[11px] uppercase tracking-[0.14em] text-muted",
                  "transition-colors hover:border-gold hover:text-gold",
                )}
              >
                {dict.common.viewAll}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
