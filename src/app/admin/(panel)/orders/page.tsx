import Link from "next/link";
import { listOrders } from "@/lib/db";
import { money, formatDateTime, prettyPhone } from "@/lib/format";
import { PageHeader, Panel, Pill, Table, Td, Th } from "@/components/admin/ui";
import {
  FULFILMENT_LABEL,
  FULFILMENT_TONE,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_TONE,
} from "@/components/admin/order-meta";
import { EmptyState, cx } from "@/components/ui/primitives";
import { TruckIcon } from "@/components/ui/icons";
import type { OrderStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const FILTERS: Array<{ key: string; label: string; match?: OrderStatus[] }> = [
  { key: "open", label: "Open" },
  { key: "placed", label: "Placed", match: ["placed"] },
  { key: "processing", label: "Processing", match: ["confirmed", "processing"] },
  { key: "shipped", label: "In transit", match: ["shipped", "out_for_delivery"] },
  { key: "delivered", label: "Delivered", match: ["delivered"] },
  { key: "cancelled", label: "Cancelled", match: ["cancelled"] },
  { key: "all", label: "All" },
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.view) ? params.view[0] : params.view;
  const view = FILTERS.some((f) => f.key === raw) ? (raw as string) : "open";

  const all = await listOrders();
  const filter = FILTERS.find((f) => f.key === view);

  const orders =
    view === "all"
      ? all
      : view === "open"
        ? all.filter((o) => o.status !== "delivered" && o.status !== "cancelled")
        : all.filter((o) => filter?.match?.includes(o.status));

  return (
    <>
      <PageHeader
        title="Orders"
        description="Each line carries the supplier SKU recorded when the order was placed, so fulfilment can be forwarded by hand until a supplier API is connected."
      />

      <div className="mb-5 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const count =
            f.key === "all"
              ? all.length
              : f.key === "open"
                ? all.filter((o) => o.status !== "delivered" && o.status !== "cancelled")
                    .length
                : all.filter((o) => f.match?.includes(o.status)).length;
          return (
            <Link
              key={f.key}
              href={`/admin/orders?view=${f.key}`}
              aria-current={view === f.key ? "page" : undefined}
              className={cx(
                "rounded-full border px-3.5 py-1.5 font-display text-[11px] uppercase tracking-[0.1em] transition",
                view === f.key
                  ? "border-gold bg-gold/12 text-gold"
                  : "border-line-2 text-muted hover:border-gold/50 hover:text-fg",
              )}
            >
              {f.label}
              <span className="ms-1.5 text-faint">{count}</span>
            </Link>
          );
        })}
      </div>

      <Panel>
        {orders.length === 0 ? (
          <EmptyState
            icon={<TruckIcon />}
            title={view === "all" ? "No orders yet" : "Nothing in this view"}
            body={
              view === "all"
                ? "Orders placed on the storefront appear here as soon as they are submitted."
                : "Try another filter above."
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Customer</Th>
                <Th>Delivery</Th>
                <Th>Placed</Th>
                <Th align="end">Total</Th>
                <Th align="end">Payment</Th>
                <Th align="end">Fulfilment</Th>
                <Th align="end">Status</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-card-2/50">
                  <Td>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-mono text-[12.5px] text-gold hover:underline"
                    >
                      {o.reference}
                    </Link>
                  </Td>
                  <Td className="max-w-[170px]">
                    <span className="block truncate">{o.address.fullName}</span>
                    <span className="block truncate text-[11.5px] text-faint">
                      {prettyPhone(o.address.phone)}
                    </span>
                  </Td>
                  <Td className="max-w-[160px]">
                    <span className="block truncate text-[12.5px]">{o.address.area}</span>
                    <span className="block truncate text-[11.5px] text-faint">
                      Zone {o.address.zone} · St {o.address.street}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap text-muted">
                    {formatDateTime(o.createdAt)}
                  </Td>
                  <Td align="end" className="whitespace-nowrap">
                    {money(o.totals.total)}
                  </Td>
                  <Td align="end" className="whitespace-nowrap">
                    <Pill tone={PAYMENT_STATUS_TONE[o.paymentStatus]}>
                      {PAYMENT_STATUS_LABEL[o.paymentStatus]}
                    </Pill>
                    <span className="mt-1 block text-[11px] text-faint">
                      {PAYMENT_METHOD_LABEL[o.paymentMethod]}
                    </span>
                  </Td>
                  <Td align="end" className="whitespace-nowrap">
                    <Pill tone={FULFILMENT_TONE[o.fulfilment]}>
                      {FULFILMENT_LABEL[o.fulfilment]}
                    </Pill>
                  </Td>
                  <Td align="end" className="whitespace-nowrap">
                    <Pill tone={ORDER_STATUS_TONE[o.status]}>
                      {ORDER_STATUS_LABEL[o.status]}
                    </Pill>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
