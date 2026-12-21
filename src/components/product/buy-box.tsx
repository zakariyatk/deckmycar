"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { PublicProduct } from "@/lib/types";
import { discountPercent, money } from "@/lib/format";
import { fitmentEnquiryMessage, productEnquiryMessage, whatsappLink } from "@/lib/whatsapp";
import { SITE_URL } from "@/lib/seo";
import { useLocale, useSettings, useStore, useToast } from "../providers";
import { Badge, Button, StockPill, cx } from "../ui/primitives";
import { HeartIcon, MinusIcon, PlusIcon, WhatsAppIcon } from "../ui/icons";

export function BuyBox({ product }: { product: PublicProduct }) {
  const { locale, dict } = useLocale();
  const settings = useSettings();
  const { addToCart, toggleWishlist, isWishlisted, recordView } = useStore();
  const toast = useToast();
  const router = useRouter();
  const [qty, setQty] = useState(1);

  // Record the view once per product so the "recently viewed" rail is real.
  useEffect(() => {
    recordView(product.id);
  }, [product.id, recordView]);

  const name = locale === "ar" ? product.nameAr || product.name : product.name;
  const off = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stock === "out_of_stock";
  const wishlisted = isWishlisted(product.id);
  const saving = product.compareAtPrice ? product.compareAtPrice - product.price : 0;

  const enquiry = whatsappLink(
    settings.whatsappNumber,
    productEnquiryMessage(product, locale, SITE_URL),
  );
  const fitmentAsk = whatsappLink(
    settings.whatsappNumber,
    fitmentEnquiryMessage(product, locale, SITE_URL),
  );

  function add() {
    addToCart(product.id, qty);
    toast.push(`${name} — ${dict.product.added}`);
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Price */}
      <div>
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="font-display text-[clamp(1.6rem,3.5vw,2.1rem)] font-semibold leading-none">
            {money(product.price, locale)}
          </span>
          {product.compareAtPrice ? (
            <>
              <span className="text-[15px] text-faint line-through">
                {money(product.compareAtPrice, locale)}
              </span>
              {off !== null ? (
                <Badge tone="gold">
                  {off}% {dict.common.off}
                </Badge>
              ) : null}
            </>
          ) : null}
        </div>
        {saving > 0 ? (
          <p className="mt-2 text-[13px] text-ok">
            {dict.product.save} {money(saving, locale)}
          </p>
        ) : null}
        {settings.taxEnabled ? null : (
          <p className="mt-2 text-[12px] text-faint">
            {locale === "ar"
              ? "السعر شامل. رسوم التوصيل تُحتسب عند الدفع."
              : "Price is final. Delivery is calculated at checkout."}
          </p>
        )}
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

      {/* Quantity + actions */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="text-[13px] text-muted">{dict.product.quantity}</span>
          <div className="flex items-center rounded-full border border-line-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              className="flex h-10 w-10 items-center justify-center text-muted transition-colors hover:text-fg disabled:opacity-40"
              aria-label="Decrease quantity"
            >
              <MinusIcon width={15} height={15} />
            </button>
            <input
              type="number"
              value={qty}
              min={1}
              max={99}
              onChange={(e) => {
                const n = Number(e.target.value);
                setQty(Number.isFinite(n) ? Math.min(99, Math.max(1, Math.floor(n))) : 1);
              }}
              aria-label={dict.product.quantity}
              className="no-spinner h-10 w-11 bg-transparent text-center font-display text-sm tabular-nums focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(99, q + 1))}
              disabled={qty >= 99}
              className="flex h-10 w-10 items-center justify-center text-muted transition-colors hover:text-fg disabled:opacity-40"
              aria-label="Increase quantity"
            >
              <PlusIcon width={15} height={15} />
            </button>
          </div>
        </div>

        <div className="flex gap-2.5">
          <Button onClick={add} disabled={soldOut} size="lg" className="flex-1">
            {soldOut ? dict.product.outOfStock : dict.product.addToCart}
          </Button>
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
              "flex h-13 w-13 shrink-0 items-center justify-center rounded-full border transition-all",
              wishlisted
                ? "border-gold/50 bg-gold/15 text-gold"
                : "border-line-2 text-muted hover:border-gold hover:text-gold",
            )}
          >
            <HeartIcon filled={wishlisted} width={19} height={19} />
          </button>
        </div>

        <Button
          variant="secondary"
          size="lg"
          disabled={soldOut}
          onClick={() => {
            addToCart(product.id, qty);
            router.push("/checkout");
          }}
          className="w-full"
        >
          {dict.product.buyNow}
        </Button>

        {/* WhatsApp is only offered when a real number is configured. */}
        {enquiry ? (
          <a
            href={enquiry}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-full border border-line-2 font-display text-[11px] uppercase tracking-[0.12em] text-muted transition-colors hover:border-[#25D366]/60 hover:text-[#25D366]"
          >
            <WhatsAppIcon width={17} height={17} />
            {dict.common.whatsapp}
          </a>
        ) : null}
      </div>

      {/* Fitment */}
      <FitmentBlock product={product} fitmentAskHref={fitmentAsk} />
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function FitmentBlock({
  product,
  fitmentAskHref,
}: {
  product: PublicProduct;
  fitmentAskHref: string | null;
}) {
  const { locale, dict } = useLocale();
  const { fitment } = product;

  if (fitment.kind === "unspecified") {
    // We say so plainly rather than guessing, and offer a way to find out.
    return (
      <div className="rounded-xl border border-warn/25 bg-warn/[0.06] p-4">
        <p className="font-display text-[12px] uppercase tracking-[0.1em] text-warn">
          {dict.product.fitmentUnknown}
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          {dict.product.fitmentUnknownBody}
        </p>
        {fitmentAskHref ? (
          <a
            href={fitmentAskHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-2 text-[12.5px] text-warn underline-offset-4 hover:underline"
          >
            <WhatsAppIcon width={15} height={15} />
            {dict.product.askOnWhatsApp}
          </a>
        ) : null}
      </div>
    );
  }

  if (fitment.kind === "universal") {
    return (
      <div className="rounded-xl border border-ok/25 bg-ok/[0.06] p-4">
        <p className="font-display text-[12px] uppercase tracking-[0.1em] text-ok">
          {dict.product.universalFit}
        </p>
        {fitment.note ? (
          <p className="mt-2 text-[13px] leading-relaxed text-muted">{fitment.note}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-info/25 bg-info/[0.06] p-4">
      <p className="font-display text-[12px] uppercase tracking-[0.1em] text-info">
        {dict.product.vehicleSpecific}
      </p>
      {fitment.note ? (
        <p className="mt-2 text-[13px] leading-relaxed text-muted">{fitment.note}</p>
      ) : null}
      {fitment.vehicles.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {fitment.vehicles.map((v) => (
            <li
              key={`${v.make}-${v.model}-${v.yearFrom}`}
              className="flex items-baseline justify-between gap-3 text-[13px]"
            >
              <span className="text-fg">
                {v.make} {v.model}
              </span>
              <span className="shrink-0 tabular-nums text-faint">
                {v.yearFrom}–{v.yearTo}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {fitmentAskHref ? (
        <a
          href={fitmentAskHref}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-2 text-[12.5px] text-info underline-offset-4 hover:underline"
        >
          <WhatsAppIcon width={15} height={15} />
          {locale === "ar" ? "سيارتي غير مذكورة" : "My car isn't listed"}
        </a>
      ) : null}
    </div>
  );
}
