import Link from "next/link";
import {
  integrationStatuses,
  listCustomers,
  listDiscounts,
  listOrders,
  listSubscribers,
} from "@/lib/db";
import { internalProducts } from "@/lib/catalog";
import { totalReviewCount } from "@/lib/reviews";
import { money, formatDateTime } from "@/lib/format";
import { PageHeader, Panel, Pill, StatCard, Table, Td, Th } from "@/components/admin/ui";
import { ORDER_STATUS_TONE, ORDER_STATUS_LABEL } from "@/components/admin/order-meta";
import { EmptyState } from "@/components/ui/primitives";
import { AlertIcon, CheckIcon, TruckIcon } from "@/components/ui/icons";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [orders, customers, subscribers, discounts] = await Promise.all([
    listOrders(),
    listCustomers(),
    listSubscribers(),
    listDiscounts(),
  ]);
  const products = await internalProducts();
  const integrations = integrationStatuses();

  // Revenue counts delivered orders only. Anything earlier can still be
  // cancelled or refused at the door, and counting it would overstate sales.
  const delivered = orders.filter((o) => o.status === "delivered");
  const revenue = delivered.reduce((sum, o) => sum + o.totals.total, 0);
  const openOrders = orders.filter(
    (o) => o.status !== "delivered" && o.status !== "cancelled",
  );
  const awaitingSupplier = orders.filter(
    (o) => o.fulfilment === "not_ordered" && o.status !== "cancelled",
  );

  const cost = delivered.reduce(
    (sum, o) =>
      sum +
      o.lines.reduce((lineSum, line) => {
        const p = products.find((pr) => pr.id === line.productId);
        return lineSum + (p ? p.supplier.costQar * line.quantity : 0);
      }, 0),
    0,
  );

  const outstanding = integrations.filter((i) => !i.configured);
  const recent = orders.slice(0, 8);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Everything here is counted from real records in this store. Nothing is estimated or illustrative."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue (delivered)"
          value={money(revenue)}
          tone="gold"
          hint={`${delivered.length} delivered ${delivered.length === 1 ? "order" : "orders"}. Orders not yet delivered are excluded.`}
        />
        <StatCard
          label="Gross margin (delivered)"
          value={money(revenue - cost)}
          tone={revenue - cost >= 0 ? "ok" : "warn"}
          hint={`Supplier cost ${money(cost)}. Excludes delivery, fees and returns.`}
        />
        <StatCard
          label="Open orders"
          value={String(openOrders.length)}
          hint={
            awaitingSupplier.length
              ? `${awaitingSupplier.length} not yet ordered from the supplier.`
              : "Nothing awaiting a supplier order."
          }
        />
        <StatCard
          label="Customers"
          value={String(customers.length)}
          hint={`${subscribers.length} newsletter ${subscribers.length === 1 ? "subscriber" : "subscribers"}.`}
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Panel
          title="Recent orders"
          description="Newest first."
          footer={
            <Link
              href="/admin/orders"
              className="font-display text-[11px] uppercase tracking-[0.14em] text-gold hover:underline"
            >
              All orders →
            </Link>
          }
        >
          {recent.length === 0 ? (
            <EmptyState
              icon={<TruckIcon />}
              title="No orders yet"
              body="Orders placed on the storefront will appear here, with the supplier SKU for each line so you can forward them for fulfilment."
            />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Reference</Th>
                  <Th>Customer</Th>
                  <Th>Placed</Th>
                  <Th align="end">Total</Th>
                  <Th align="end">Status</Th>
                </tr>
              </thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id}>
                    <Td>
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-mono text-[12.5px] text-gold hover:underline"
                      >
                        {o.reference}
                      </Link>
                    </Td>
                    <Td className="max-w-[180px] truncate">{o.address.fullName}</Td>
                    <Td className="whitespace-nowrap text-muted">
                      {formatDateTime(o.createdAt)}
                    </Td>
                    <Td align="end" className="whitespace-nowrap">
                      {money(o.totals.total)}
                    </Td>
                    <Td align="end">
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

        <div className="space-y-5">
          <Panel
            title="Setup status"
            description="What is actually connected, and what is not."
          >
            <ul className="space-y-3.5">
              {integrations.map((i) => (
                <li key={i.key} className="flex gap-3">
                  <span className="mt-0.5 shrink-0">
                    {i.configured ? (
                      <CheckIcon className="h-[18px] w-[18px] text-ok" />
                    ) : (
                      <AlertIcon className="h-[18px] w-[18px] text-warn" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] text-fg">{i.label}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                      {i.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {outstanding.length > 0 ? (
              <p className="mt-5 border-t border-line pt-4 text-[12px] leading-relaxed text-faint">
                {outstanding.length} of {integrations.length} integrations are not
                configured. The store runs without them, but the features they power
                stay switched off rather than pretending to work.
              </p>
            ) : null}
          </Panel>

          <Panel title="Catalogue">
            <dl className="space-y-2.5 text-[13px]">
              <Row label="Products listed" value={String(products.length)} />
              <Row
                label="Sample products"
                value={String(products.filter((p) => p.isDemo).length)}
              />
              <Row
                label="Out of stock"
                value={String(products.filter((p) => p.stock === "out_of_stock").length)}
              />
              <Row
                label="Featured"
                value={String(products.filter((p) => p.featured).length)}
              />
              <Row
                label="Best sellers (curated)"
                value={String(products.filter((p) => p.bestSeller).length)}
              />
              <Row label="Customer reviews" value={String(totalReviewCount())} />
              <Row
                label="Discount codes"
                value={`${discounts.filter((d) => d.active).length} active / ${discounts.length}`}
              />
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-fg">{value}</dd>
    </div>
  );
}
