import Link from "next/link";
import { notFound } from "next/navigation";
import { findOrderById } from "@/lib/db";
import { internalProductById } from "@/lib/catalog";
import { money, formatDateTime, prettyPhone } from "@/lib/format";
import {
  fulfilWithCjAction,
  refreshCjOrderAction,
  updateOrderAction,
} from "@/lib/admin/actions";
import {
  Field,
  Flash,
  Input,
  PageHeader,
  Panel,
  Pill,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from "@/components/admin/ui";
import {
  FULFILMENT_LABEL,
  FULFILMENT_TONE,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/components/admin/order-meta";
import { Button, Notice } from "@/components/ui/primitives";
import { whatsappLink } from "@/lib/whatsapp";
import { readSettings } from "@/lib/db";
import type { FulfilmentStatus, OrderStatus, PaymentStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const ORDER_STATUSES: OrderStatus[] = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];
const FULFILMENTS: FulfilmentStatus[] = [
  "not_ordered",
  "ordered_from_supplier",
  "supplier_shipped",
  "received",
  "dispatched",
];
const PAYMENTS: PaymentStatus[] = ["pending", "paid", "failed", "refunded"];

export default async function AdminOrderDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const order = await findOrderById(id);
  if (!order) notFound();

  const settings = await readSettings();
  // Opens a chat with the customer, pre-filled with their own reference so
  // the operator never has to retype it. Nothing is sent automatically.
  const customerWhatsapp = whatsappLink(
    order.address.phone.startsWith("974")
      ? order.address.phone
      : `974${order.address.phone}`,
    `Hi ${order.address.fullName.split(" ")[0]}, this is ${settings.businessName} about your order ${order.reference}.`,
  );

  // Supplier cost is read fresh from the catalogue. The order itself stores
  // only the SKU, so historical cost changes are not misrepresented as the
  // cost at the time of sale — this is today's cost, labelled as such.
  const lineProducts = await Promise.all(
    order.lines.map((line) => internalProductById(line.productId)),
  );
  const lineCosts = order.lines.map((line, i) => ({
    line,
    supplier: lineProducts[i]?.supplier ?? null,
  }));
  const knownCost = lineCosts.reduce(
    (sum, { line, supplier }) => sum + (supplier ? supplier.costQar * line.quantity : 0),
    0,
  );
  const allCostsKnown = lineCosts.every(({ supplier }) => supplier !== null);

  return (
    <>
      <PageHeader
        title={order.reference}
        description={`Placed ${formatDateTime(order.createdAt)}. Last updated ${formatDateTime(order.updatedAt)}.`}
        actions={
          <Link
            href="/admin/orders"
            className="font-display text-[11px] uppercase tracking-[0.14em] text-muted hover:text-gold"
          >
            ← All orders
          </Link>
        }
      />

      <Flash
        ok={typeof sp.ok === "string" ? sp.ok : undefined}
        err={typeof sp.err === "string" ? sp.err : undefined}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Pill tone={ORDER_STATUS_TONE[order.status]}>
          {ORDER_STATUS_LABEL[order.status]}
        </Pill>
        <Pill tone={FULFILMENT_TONE[order.fulfilment]}>
          {FULFILMENT_LABEL[order.fulfilment]}
        </Pill>
        <Pill tone="neutral">{PAYMENT_METHOD_LABEL[order.paymentMethod]}</Pill>
        <Pill tone="neutral">{PAYMENT_STATUS_LABEL[order.paymentStatus]}</Pill>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Panel title="Items" description="Supplier references are internal only.">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Supplier SKU</Th>
                  <Th align="end">Unit</Th>
                  <Th align="end">Qty</Th>
                  <Th align="end">Line</Th>
                </tr>
              </thead>
              <tbody>
                {lineCosts.map(({ line, supplier }) => (
                  <tr key={line.productId}>
                    <Td className="max-w-[260px]">
                      <Link
                        href={`/admin/products/${line.productId}`}
                        className="hover:text-gold hover:underline"
                      >
                        {line.name}
                      </Link>
                      {supplier ? (
                        <span className="mt-0.5 block text-[11.5px] text-faint">
                          {supplier.name}
                          {supplier.leadTimeDays
                            ? ` · supplier dispatch ${supplier.leadTimeDays}d`
                            : ""}
                        </span>
                      ) : (
                        <span className="mt-0.5 block text-[11.5px] text-warn">
                          No longer in the catalogue
                        </span>
                      )}
                    </Td>
                    <Td className="font-mono text-[12px] text-muted">
                      {line.supplierSku ?? "—"}
                    </Td>
                    <Td align="end" className="whitespace-nowrap">
                      {money(line.unitPrice)}
                    </Td>
                    <Td align="end">{line.quantity}</Td>
                    <Td align="end" className="whitespace-nowrap">
                      {money(line.lineTotal)}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>

            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
              <Line label="Subtotal" value={money(order.totals.subtotal)} />
              {order.totals.discount > 0 ? (
                <Line
                  label={`Discount${order.discountCode ? ` (${order.discountCode})` : ""}`}
                  value={`−${money(order.totals.discount)}`}
                />
              ) : null}
              <Line label="Delivery" value={money(order.totals.deliveryFee)} />
              {order.totals.codFee > 0 ? (
                <Line label="Cash-on-delivery fee" value={money(order.totals.codFee)} />
              ) : null}
              {order.totals.tax > 0 ? (
                <Line label={settings.taxLabel} value={money(order.totals.tax)} />
              ) : null}
              <div className="flex items-baseline justify-between gap-4 border-t border-line pt-2.5">
                <dt className="font-display text-[13px] tracking-wide text-fg">Total</dt>
                <dd className="font-display text-[17px] text-gold">
                  {money(order.totals.total)}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl border border-line-2 bg-ink-2 px-4 py-3.5">
              <p className="font-display text-[10.5px] uppercase tracking-[0.14em] text-faint">
                Internal margin estimate
              </p>
              <p className="mt-1.5 text-[13px] text-fg">
                Goods {money(order.totals.subtotal - order.totals.discount)} − supplier
                cost {money(knownCost)} ={" "}
                <span className="text-gold">
                  {money(order.totals.subtotal - order.totals.discount - knownCost)}
                </span>
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
                {allCostsKnown
                  ? "Costs are today's supplier prices, not the cost at the time of sale. Delivery, payment fees and returns are not included."
                  : "Incomplete: one or more products are no longer in the catalogue, so their cost could not be read."}
              </p>
            </div>
          </Panel>

          <Panel
            title="Supplier fulfilment"
            description="Placing the order with CJdropshipping, by hand and on purpose."
          >
            <div className="space-y-4 px-5 py-5">
              {order.supplierOrder ? (
                <>
                  <div className="rounded-xl border border-ok/30 bg-ok/10 px-4 py-3.5 text-[13px] leading-relaxed">
                    <p className="text-fg">
                      Sent to CJ as{" "}
                      <span className="font-mono">{order.supplierOrder.orderId}</span>
                      {order.supplierOrder.sandbox ? " in SANDBOX" : ""}, on{" "}
                      {formatDateTime(order.supplierOrder.placedAt)}.
                    </p>
                    <p className="mt-1.5 text-muted">
                      {order.supplierOrder.sandbox
                        ? "A sandbox order exists in CJ's system and will never be picked, packed or shipped. Nothing is on its way to the customer."
                        : "Created unpaid. CJ does not pick it until someone pays it in My CJ."}
                    </p>
                    {order.supplierOrder.shippingMethod ? (
                      <p className="mt-1.5 text-faint">
                        Shipping method: {order.supplierOrder.shippingMethod}
                      </p>
                    ) : null}
                    {order.supplierOrder.status ? (
                      <p className="mt-1.5 text-faint">
                        CJ status: <span className="font-mono">{order.supplierOrder.status}</span>
                      </p>
                    ) : null}
                  </div>

                  <form action={refreshCjOrderAction} className="flex items-center gap-3">
                    <input type="hidden" name="id" value={order.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      Refresh from CJ
                    </Button>
                    <span className="text-[11.5px] leading-snug text-faint">
                      Reads back CJ&apos;s status and fills in the tracking number once
                      there is one. It never overwrites a tracking reference you typed,
                      and never moves the order backwards.
                    </span>
                  </form>

                  {order.supplierOrder.skipped.length > 0 ? (
                    <div className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-3.5">
                      <p className="text-[13px] text-warn">
                        {order.supplierOrder.skipped.length} line
                        {order.supplierOrder.skipped.length === 1 ? " was" : "s were"} not
                        sent to CJ. Fulfil {order.supplierOrder.skipped.length === 1 ? "it" : "them"}{" "}
                        yourself.
                      </p>
                      <ul className="mt-2 space-y-1">
                        {order.supplierOrder.skipped.map((s) => (
                          <li key={s.productId} className="text-[12px] text-muted">
                            <span className="text-fg">{s.name}</span> — {s.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <p className="text-[13px] leading-relaxed text-muted">
                    This buys the goods from CJ and gives them the customer&apos;s address.
                    It is a button rather than something that happens at checkout: with cash
                    on delivery the money arrives at the door, so an order placed
                    automatically would buy stock for anyone who felt like typing an
                    address.
                  </p>
                  <p className="text-[13px] leading-relaxed text-muted">
                    The CJ order is created <strong className="text-fg">unpaid</strong>.
                    Nothing is charged until you pay it in My CJ.
                  </p>
                  <form action={fulfilWithCjAction}>
                    <input type="hidden" name="id" value={order.id} />
                    <Button type="submit" variant="secondary" size="md">
                      Send to CJdropshipping
                    </Button>
                  </form>
                </>
              )}
            </div>
          </Panel>

          <Panel
            title="Update order"
            description="A status change is appended to the timeline, never overwritten."
          >
            <form action={updateOrderAction} className="space-y-4">
              <input type="hidden" name="id" value={order.id} />

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Order status" htmlFor="status">
                  <Select id="status" name="status" defaultValue={order.status}>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Fulfilment" htmlFor="fulfilment">
                  <Select id="fulfilment" name="fulfilment" defaultValue={order.fulfilment}>
                    {FULFILMENTS.map((s) => (
                      <option key={s} value={s}>
                        {FULFILMENT_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Payment"
                  htmlFor="paymentStatus"
                  hint={
                    order.paymentMethod === "cod"
                      ? "Mark paid only once cash is collected."
                      : undefined
                  }
                >
                  <Select
                    id="paymentStatus"
                    name="paymentStatus"
                    defaultValue={order.paymentStatus}
                  >
                    {PAYMENTS.map((s) => (
                      <option key={s} value={s}>
                        {PAYMENT_STATUS_LABEL[s]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field
                label="Courier tracking reference"
                htmlFor="trackingRef"
                hint="Shown to the customer on their order page. Leave blank until the courier has issued one."
              >
                <Input
                  id="trackingRef"
                  name="trackingRef"
                  defaultValue={order.trackingRef ?? ""}
                  placeholder="e.g. QP-1184402"
                />
              </Field>

              <Field
                label="Internal note"
                htmlFor="notes"
                hint="Not shown to the customer."
              >
                <Textarea id="notes" name="notes" defaultValue={order.notes ?? ""} />
              </Field>

              <Field
                label="Timeline note"
                htmlFor="timelineNote"
                hint="Recorded against this status change."
              >
                <Input
                  id="timelineNote"
                  name="timelineNote"
                  placeholder="e.g. Customer asked for evening delivery"
                />
              </Field>

              <Button type="submit">Save changes</Button>
            </form>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Deliver to">
            <address className="space-y-1 text-[13.5px] not-italic leading-relaxed text-fg">
              <p className="font-display">{order.address.fullName}</p>
              <p>{order.address.area}</p>
              <p className="text-muted">
                Zone {order.address.zone} · Street {order.address.street} · Building{" "}
                {order.address.building}
                {order.address.unit ? ` · Unit ${order.address.unit}` : ""}
              </p>
              <p className="pt-1.5">
                <a
                  href={`tel:+974${order.address.phone}`}
                  className="text-gold hover:underline"
                >
                  {prettyPhone(order.address.phone)}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${order.address.email}`}
                  className="break-all text-muted hover:text-gold"
                >
                  {order.address.email}
                </a>
              </p>
            </address>

            {order.address.instructions ? (
              <p className="mt-4 rounded-lg border border-line-2 bg-ink-2 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-muted">
                <span className="font-display text-[10.5px] uppercase tracking-[0.12em] text-faint">
                  Delivery note
                </span>
                <br />
                {order.address.instructions}
              </p>
            ) : null}

            {customerWhatsapp ? (
              <a
                href={customerWhatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block font-display text-[11px] uppercase tracking-[0.14em] text-gold hover:underline"
              >
                Message on WhatsApp →
              </a>
            ) : null}
          </Panel>

          <Panel title="Timeline">
            <ol className="space-y-4">
              {order.timeline
                .slice()
                .reverse()
                .map((event, i) => (
                  <li key={`${event.at}-${i}`} className="flex gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                    <div className="min-w-0">
                      <p className="text-[13px] text-fg">
                        {ORDER_STATUS_LABEL[event.status]}
                      </p>
                      <p className="text-[11.5px] text-faint">
                        {formatDateTime(event.at)}
                      </p>
                      {event.note ? (
                        <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                          {event.note}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
            </ol>
          </Panel>

          {order.paymentMethod !== "cod" ? (
            <Notice tone="warn" title="Non-COD order">
              This order was recorded with a card payment method. No payment gateway is
              connected, so nothing has been charged — collect payment through a real
              provider before dispatching.
            </Notice>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-fg">{value}</dd>
    </div>
  );
}
