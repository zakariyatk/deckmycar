"use client";

import Link from "next/link";
import { useLocale, useSettings, useStore } from "@/components/providers";
import { useCartProducts } from "@/components/cart/use-cart-products";
import { ProductImage } from "@/components/product/product-art";
import { EmptyState, Skeleton, buttonClass, cx } from "@/components/ui/primitives";
import { CartIcon, MinusIcon, PlusIcon, TrashIcon, WhatsAppIcon } from "@/components/ui/icons";
import { money } from "@/lib/format";
import { computeTotals } from "@/lib/cart-math";
import { orderEnquiryMessage, whatsappLink } from "@/lib/whatsapp";

export default function CartPage() {
  const { locale, dict } = useLocale();
  const settings = useSettings();
  const { setQuantity, removeFromCart, ready } = useStore();
  const { lines, loading } = useCartProducts();

  // Delivery is unknown until an area is chosen at checkout, so it is shown
  // as "calculated at checkout" rather than guessed at here.
  const totals = computeTotals({
    lines,
    settings,
    deliveryFee: null,
    paymentMethod: "cod",
  });

  const itemCount = lines.reduce((n, l) => n + l.quantity, 0);

  const waOrder = whatsappLink(
    settings.whatsappNumber,
    orderEnquiryMessage(
      lines.map((l) => ({
        name: locale === "ar" ? l.product.nameAr || l.product.name : l.product.name,
        quantity: l.quantity,
      })),
      money(totals.subtotal, locale),
      locale,
    ),
  );

  if (!ready || loading) {
    return (
      <div className="shell py-12">
        <Skeleton className="mb-8 h-10 w-48" />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="shell py-16">
        <h1 className="mb-8 text-[clamp(1.75rem,4vw,2.5rem)]">{dict.cart.title}</h1>
        <EmptyState
          icon={<CartIcon width={22} height={22} />}
          title={dict.cart.empty}
          body={dict.cart.emptyBody}
          action={
            <Link href="/shop" className={buttonClass("primary", "md")}>
              {dict.cart.continueShopping}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="shell py-10 lg:py-14">
      <header className="mb-8 flex flex-wrap items-baseline gap-3">
        <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">{dict.cart.title}</h1>
        <span className="text-[14px] text-faint">
          {itemCount} {itemCount === 1 ? dict.cart.item : dict.cart.items}
        </span>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        {/* Lines */}
        <ul className="space-y-3.5">
          {lines.map((line) => {
            const name =
              locale === "ar"
                ? line.product.nameAr || line.product.name
                : line.product.name;
            const soldOut = line.product.stock === "out_of_stock";

            return (
              <li
                key={line.product.id}
                className="flex gap-4 rounded-[14px] border border-line bg-card p-3.5 sm:p-4"
              >
                <Link
                  href={`/product/${line.product.slug}`}
                  className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[10px] bg-ink-2 sm:h-28 sm:w-28"
                >
                  <ProductImage
                    images={line.product.images}
                    name={name}
                    slug={line.product.slug}
                    category={line.product.category}
                    sizes="112px"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-[10px] uppercase tracking-[0.15em] text-faint">
                        {line.product.brand}
                      </p>
                      <h2 className="mt-1 text-[14.5px] leading-snug">
                        <Link
                          href={`/product/${line.product.slug}`}
                          className="transition-colors hover:text-gold"
                        >
                          {name}
                        </Link>
                      </h2>
                      {soldOut ? (
                        <p className="mt-1 text-[12px] text-bad">{dict.product.outOfStock}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(line.product.id)}
                      aria-label={`${dict.cart.remove} — ${name}`}
                      className="shrink-0 text-faint transition-colors hover:text-bad"
                    >
                      <TrashIcon width={17} height={17} />
                    </button>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center rounded-full border border-line-2">
                      <button
                        type="button"
                        onClick={() => setQuantity(line.product.id, line.quantity - 1)}
                        className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-fg"
                        aria-label="Decrease quantity"
                      >
                        <MinusIcon width={14} height={14} />
                      </button>
                      <span className="w-8 text-center font-display text-[13px] tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(line.product.id, line.quantity + 1)}
                        className="flex h-9 w-9 items-center justify-center text-muted transition-colors hover:text-fg"
                        aria-label="Increase quantity"
                      >
                        <PlusIcon width={14} height={14} />
                      </button>
                    </div>

                    <div className="text-end">
                      <p className="font-display text-[15px] font-semibold">
                        {money(line.lineTotal, locale)}
                      </p>
                      {line.quantity > 1 ? (
                        <p className="text-[11.5px] text-faint">
                          {money(line.product.price, locale)} × {line.quantity}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[14px] border border-line bg-card p-5">
            <h2 className="mb-5 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
              {dict.checkout.orderSummary}
            </h2>

            <dl className="space-y-3 text-[14px]">
              <Row label={dict.cart.subtotal} value={money(totals.subtotal, locale)} />
              <Row
                label={dict.cart.delivery}
                value={dict.cart.deliveryAtCheckout}
                muted
              />
              {settings.codEnabled && settings.codFee > 0 ? (
                <Row label={dict.cart.codFee} value={money(settings.codFee, locale)} muted />
              ) : null}
            </dl>

            <div className="my-5 h-px bg-line" />

            <div className="flex items-baseline justify-between">
              <span className="font-display text-[13px] uppercase tracking-[0.12em]">
                {dict.cart.total}
              </span>
              <span className="font-display text-xl font-semibold">
                {money(totals.subtotal, locale)}
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-faint">
              {dict.cart.deliveryAtCheckout}
            </p>

            {settings.freeDeliveryThreshold !== null &&
            totals.freeDeliveryShortfall !== null &&
            totals.freeDeliveryShortfall > 0 ? (
              <p className="mt-3 rounded-lg bg-ink-2 px-3 py-2 text-[12.5px] text-gold">
                {money(totals.freeDeliveryShortfall, locale)} {dict.cart.freeDeliveryProgress}
              </p>
            ) : null}

            <Link href="/checkout" className={buttonClass("primary", "lg", "mt-5 w-full")}>
              {dict.cart.checkout}
            </Link>

            <Link
              href="/shop"
              className={cx(
                "mt-2.5 flex h-11 w-full items-center justify-center rounded-full",
                "font-display text-[11px] uppercase tracking-[0.12em] text-muted",
                "transition-colors hover:text-fg",
              )}
            >
              {dict.cart.continueShopping}
            </Link>

            {waOrder ? (
              <a
                href={waOrder}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line-2 font-display text-[11px] uppercase tracking-[0.12em] text-muted transition-colors hover:border-[#25D366]/60 hover:text-[#25D366]"
              >
                <WhatsAppIcon width={16} height={16} />
                {locale === "ar" ? "اطلب عبر واتساب" : "Order on WhatsApp"}
              </a>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className={muted ? "text-[13px] text-faint" : "text-fg"}>{value}</dd>
    </div>
  );
}
