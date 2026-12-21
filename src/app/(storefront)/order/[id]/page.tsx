"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useLocale } from "@/components/providers";
import { EmptyState, Skeleton, buttonClass, cx } from "@/components/ui/primitives";
import { AlertIcon, CheckIcon, PinIcon, TruckIcon } from "@/components/ui/icons";
import { formatDateTime, money, prettyPhone } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { appPath } from "@/lib/base-path";

type CustomerOrder = Omit<Order, "lines"> & {
  lines: Array<Omit<Order["lines"][number], "supplierSku">>;
};

const FLOW: OrderStatus[] = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
];

const STATUS_LABELS: Record<OrderStatus, { en: string; ar: string }> = {
  placed: { en: "Order placed", ar: "تم استلام الطلب" },
  confirmed: { en: "Confirmed", ar: "تم التأكيد" },
  processing: { en: "Processing", ar: "قيد التجهيز" },
  shipped: { en: "Shipped", ar: "تم الشحن" },
  out_for_delivery: { en: "Out for delivery", ar: "خارج للتوصيل" },
  delivered: { en: "Delivered", ar: "تم التسليم" },
  cancelled: { en: "Cancelled", ar: "ملغي" },
};

/**
 * useSearchParams needs a Suspense boundary, otherwise the whole route is
 * forced out of static rendering at build time.
 */
export default function OrderPageRoute() {
  return (
    <Suspense
      fallback={
        <div className="shell py-12">
          <Skeleton className="mb-6 h-10 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <OrderPage />
    </Suspense>
  );
}

function OrderPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const { locale, dict } = useLocale();
  const justPlaced = search.get("placed") === "1";

  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    const id = params?.id;
    if (!id) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(appPath(`/api/orders/${id}`), { signal: controller.signal });
        if (!res.ok) {
          setState("missing");
          return;
        }
        const body = (await res.json()) as { ok: boolean; order: CustomerOrder };
        setOrder(body.order);
        setState("ready");
      } catch (err) {
        if ((err as Error).name !== "AbortError") setState("missing");
      }
    })();
    return () => controller.abort();
  }, [params?.id]);

  if (state === "loading") {
    return (
      <div className="shell py-12">
        <Skeleton className="mb-6 h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (state === "missing" || !order) {
    return (
      <div className="shell py-16">
        <EmptyState
          icon={<AlertIcon width={22} height={22} />}
          title={locale === "ar" ? "لم يتم العثور على الطلب" : "Order not found"}
          body={
            locale === "ar"
              ? "تحقق من الرابط، أو راسلنا ومعك رقم الطلب."
              : "Check the link, or contact us quoting your order reference."
          }
          action={
            <Link href="/contact" className={buttonClass("secondary", "md")}>
              {dict.footer.contact}
            </Link>
          }
        />
      </div>
    );
  }

  const cancelled = order.status === "cancelled";
  const currentIndex = FLOW.indexOf(order.status);

  return (
    <div className="shell py-10 lg:py-14">
      {justPlaced ? (
        <div className="mb-8 flex items-start gap-4 rounded-[14px] border border-ok/30 bg-ok/[0.07] p-5 sm:items-center">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ok/20 text-ok">
            <CheckIcon width={22} height={22} />
          </span>
          <div>
            <h1 className="text-xl">{dict.order.confirmedTitle}</h1>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
              {dict.order.confirmedBody}
            </p>
          </div>
        </div>
      ) : (
        <h1 className="mb-8 text-[clamp(1.6rem,4vw,2.4rem)]">{dict.order.trackOrder}</h1>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <div className="space-y-6">
          {/* Reference + status */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-line bg-card p-5">
            <div>
              <p className="font-display text-[10.5px] uppercase tracking-[0.18em] text-faint">
                {dict.order.reference}
              </p>
              <p className="mt-1.5 font-display text-xl font-semibold tracking-wide text-gold">
                {order.reference}
              </p>
            </div>
            <div className="text-end">
              <p className="font-display text-[10.5px] uppercase tracking-[0.18em] text-faint">
                {dict.order.placedOn}
              </p>
              <p className="mt-1.5 text-[13.5px]">{formatDateTime(order.createdAt, locale)}</p>
            </div>
          </div>

          {/* Timeline */}
          <div className="rounded-[14px] border border-line bg-card p-5">
            <h2 className="mb-5 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
              {dict.order.status}
            </h2>

            {cancelled ? (
              <p className="flex items-center gap-2.5 text-[14px] text-bad">
                <AlertIcon width={18} height={18} />
                {STATUS_LABELS.cancelled[locale]}
              </p>
            ) : (
              <ol className="relative space-y-5 ps-7">
                <span className="absolute inset-y-1 start-[9px] w-px bg-line" aria-hidden="true" />
                {FLOW.map((status, i) => {
                  const done = i <= currentIndex;
                  const current = i === currentIndex;
                  const event = order.timeline.find((t) => t.status === status);
                  return (
                    <li key={status} className="relative">
                      <span
                        aria-hidden="true"
                        className={cx(
                          "absolute -start-7 top-0.5 flex h-[19px] w-[19px] items-center justify-center rounded-full border-2",
                          done
                            ? "border-gold bg-gold text-ink"
                            : "border-line-2 bg-ink",
                          current && "ring-4 ring-gold/15",
                        )}
                      >
                        {done ? <CheckIcon width={11} height={11} strokeWidth={3} /> : null}
                      </span>
                      <p
                        className={cx(
                          "text-[14px]",
                          done ? "text-fg" : "text-faint",
                          current && "text-gold",
                        )}
                      >
                        {STATUS_LABELS[status][locale]}
                      </p>
                      {event ? (
                        <p className="mt-0.5 text-[12px] text-faint">
                          {formatDateTime(event.at, locale)}
                          {event.note ? ` · ${event.note}` : ""}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            )}

            {order.trackingRef ? (
              <p className="mt-5 flex items-center gap-2 rounded-lg bg-ink-2 px-3.5 py-2.5 text-[13px]">
                <TruckIcon width={16} height={16} className="text-gold" />
                {locale === "ar" ? "رقم التتبع" : "Tracking reference"}:{" "}
                <span className="font-display">{order.trackingRef}</span>
              </p>
            ) : null}
          </div>

          {/* Items */}
          <div className="rounded-[14px] border border-line bg-card p-5">
            <h2 className="mb-4 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
              {dict.checkout.orderSummary}
            </h2>
            <ul className="divide-y divide-line">
              {order.lines.map((l) => (
                <li key={l.productId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line-2 font-display text-[11px] tabular-nums text-muted">
                    {l.quantity}
                  </span>
                  <Link
                    href={`/product/${l.slug}`}
                    className="min-w-0 flex-1 truncate text-[13.5px] transition-colors hover:text-gold"
                  >
                    {l.name}
                  </Link>
                  <span className="shrink-0 font-display text-[13.5px]">
                    {money(l.lineTotal, locale)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Side */}
        <aside className="space-y-4">
          <div className="rounded-[14px] border border-line bg-card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
              <PinIcon width={15} height={15} />
              {dict.order.deliverTo}
            </h2>
            <address className="space-y-1 text-[13.5px] not-italic leading-relaxed text-muted">
              <p className="text-fg">{order.address.fullName}</p>
              <p>{prettyPhone(order.address.phone)}</p>
              <p>{order.address.email}</p>
              <p className="pt-2">
                {order.address.area}
                <br />
                {locale === "ar" ? "منطقة" : "Zone"} {order.address.zone} ·{" "}
                {locale === "ar" ? "شارع" : "Street"} {order.address.street} ·{" "}
                {locale === "ar" ? "مبنى" : "Building"} {order.address.building}
                {order.address.unit ? (
                  <>
                    <br />
                    {order.address.unit}
                  </>
                ) : null}
              </p>
              {order.address.instructions ? (
                <p className="pt-2 text-faint">{order.address.instructions}</p>
              ) : null}
            </address>
          </div>

          <div className="rounded-[14px] border border-line bg-card p-5">
            <h2 className="mb-4 font-display text-[12px] uppercase tracking-[0.16em] text-gold">
              {dict.order.payment}
            </h2>
            <dl className="space-y-2.5 text-[13.5px]">
              <Row label={dict.cart.subtotal} value={money(order.totals.subtotal, locale)} />
              {order.totals.discount > 0 ? (
                <Row
                  label={dict.cart.discount}
                  value={`− ${money(order.totals.discount, locale)}`}
                />
              ) : null}
              <Row label={dict.cart.delivery} value={money(order.totals.deliveryFee, locale)} />
              {order.totals.codFee > 0 ? (
                <Row label={dict.cart.codFee} value={money(order.totals.codFee, locale)} />
              ) : null}
              {order.totals.tax > 0 ? (
                <Row label="Tax" value={money(order.totals.tax, locale)} />
              ) : null}
            </dl>
            <div className="my-4 h-px bg-line" />
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[12.5px] uppercase tracking-[0.12em]">
                {dict.cart.total}
              </span>
              <span className="font-display text-lg font-semibold">
                {money(order.totals.total, locale)}
              </span>
            </div>
            <p className="mt-3 text-[12.5px] text-muted">
              {order.paymentMethod === "cod" ? dict.checkout.cod : dict.checkout.card} ·{" "}
              {order.paymentStatus === "paid"
                ? locale === "ar"
                  ? "مدفوع"
                  : "Paid"
                : locale === "ar"
                  ? "في انتظار الدفع"
                  : "Payment pending"}
            </p>
          </div>

          <Link href="/shop" className={buttonClass("secondary", "md", "w-full")}>
            {dict.cart.continueShopping}
          </Link>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-fg">{value}</dd>
    </div>
  );
}
