"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale } from "@/components/providers";
import { EmptyState, Notice, Skeleton, buttonClass } from "@/components/ui/primitives";
import { BoxIcon, ChevronRight, InfoIcon } from "@/components/ui/icons";
import { formatDate, money } from "@/lib/format";
import { listRememberedOrders, noRememberedOrders } from "@/lib/order-history";
import { subscribeStore } from "@/lib/client-store";
import type { Order } from "@/lib/types";
import { appPath } from "@/lib/base-path";

/* Stable empty value: a new [] each render would defeat memoisation. */
const NO_SUMMARIES: Summary[] = [];

type Summary = {
  id: string;
  reference: string;
  createdAt: string;
  status: Order["status"];
  total: number;
  itemCount: number;
};

export default function OrdersPage() {
  const { locale, dict } = useLocale();
  const [orders, setOrders] = useState<Summary[] | null>(null);

  // The remembered list comes from this browser, so the first render can
  // already tell whether there is anything to wait for.
  const remembered = useSyncExternalStore(
    subscribeStore,
    listRememberedOrders,
    noRememberedOrders,
  );
  const loading = remembered.length > 0 && orders === null;
  const list = orders ?? NO_SUMMARIES;

  useEffect(() => {
    if (remembered.length === 0) return;
    const controller = new AbortController();
    (async () => {
      const results = await Promise.all(
        remembered.map(async (r) => {
          try {
            const res = await fetch(appPath(`/api/orders/${r.id}`), { signal: controller.signal });
            if (!res.ok) return null;
            const body = (await res.json()) as { order: Order };
            return {
              id: body.order.id,
              reference: body.order.reference,
              createdAt: body.order.createdAt,
              status: body.order.status,
              total: body.order.totals.total,
              itemCount: body.order.lines.reduce((n, l) => n + l.quantity, 0),
            } satisfies Summary;
          } catch {
            return null;
          }
        }),
      );
      setOrders(results.filter((r): r is Summary => r !== null));
    })();
    return () => controller.abort();
  }, [remembered]);

  return (
    <div className="shell py-10 lg:py-14">
      <h1 className="mb-6 text-[clamp(1.75rem,4vw,2.5rem)]">{dict.order.myOrders}</h1>

      <div className="mb-8 max-w-2xl">
        <Notice tone="info" icon={<InfoIcon width={16} height={16} />}>
          {locale === "ar"
            ? "تُحفظ الطلبات على هذا الجهاز حالياً. سيتم ربط الحسابات عند تفعيل تسجيل الدخول، وعندها ستظهر طلباتك على أي جهاز."
            : "Orders are stored on this device for now. Customer accounts go live once sign-in is connected, and your orders will then follow you across devices."}
        </Notice>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={<BoxIcon width={22} height={22} />}
          title={dict.order.noOrders}
          body={dict.order.noOrdersBody}
          action={
            <Link href="/shop" className={buttonClass("primary", "md")}>
              {dict.cart.continueShopping}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {list.map((o) => (
            <li key={o.id}>
              <Link
                href={`/order/${o.id}`}
                className="flex items-center gap-4 rounded-[14px] border border-line bg-card p-5 transition-colors hover:border-line-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15px] font-semibold tracking-wide text-gold">
                    {o.reference}
                  </p>
                  <p className="mt-1 text-[12.5px] text-faint">
                    {formatDate(o.createdAt, locale)} · {o.itemCount}{" "}
                    {o.itemCount === 1 ? dict.cart.item : dict.cart.items}
                  </p>
                </div>
                <div className="text-end">
                  <p className="font-display text-[15px]">{money(o.total, locale)}</p>
                  <p className="mt-1 text-[12px] capitalize text-muted">
                    {o.status.replace(/_/g, " ")}
                  </p>
                </div>
                <ChevronRight width={16} height={16} className="shrink-0 text-faint rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
