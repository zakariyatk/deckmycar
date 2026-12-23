import { listBanners, listDiscounts, listSubscribers } from "@/lib/db";
import { internalProducts } from "@/lib/catalog";
import {
  DISCOUNT_STATE_LABEL,
  DISCOUNT_STATE_TONE,
  discountState,
} from "@/lib/discounts";
import { money, formatDate } from "@/lib/format";
import {
  deleteDiscountAction,
  removeSubscriberAction,
  saveBannerAction,
  saveDiscountAction,
} from "@/lib/admin/actions";
import {
  Checkbox,
  Field,
  Flash,
  Input,
  PageHeader,
  Panel,
  Pill,
  Select,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/primitives";
import Link from "next/link";

export const dynamic = "force-dynamic";

function discountSummary(kind: string, value: number): string {
  if (kind === "percent") return `${value}% off`;
  if (kind === "fixed") return `${money(value)} off`;
  return "Free delivery";
}

export default async function AdminMarketingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const [discounts, subscribers, banners] = await Promise.all([
    listDiscounts(),
    listSubscribers(),
    listBanners(),
  ]);

  const products = await internalProducts();
  const featured = products.filter((p) => p.featured);
  const bestSellers = products.filter((p) => p.bestSeller);
  const activeBanner = banners.find((b) => b.active);

  return (
    <>
      <PageHeader
        title="Marketing"
        description="Discount codes, the homepage promo banner, merchandising and the newsletter list."
      />

      <Flash
        ok={typeof sp.ok === "string" ? sp.ok : undefined}
        err={typeof sp.err === "string" ? sp.err : undefined}
      />

      <div className="space-y-5">
        <Panel
          title="Discount codes"
          description="Validated and applied server-side at checkout. The browser never decides a discount."
        >
          {discounts.length === 0 ? (
            <p className="text-[13px] text-muted">No codes yet.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Code</Th>
                  <Th>Discount</Th>
                  <Th align="end">Min spend</Th>
                  <Th>Expires</Th>
                  <Th align="end">Used</Th>
                  <Th align="end">Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {discounts.map((d) => {
                  const state = discountState(d);
                  return (
                    <tr key={d.code}>
                      <Td className="font-mono text-[12.5px] text-gold">{d.code}</Td>
                      <Td>{discountSummary(d.kind, d.value)}</Td>
                      <Td align="end" className="whitespace-nowrap">
                        {d.minSubtotal > 0 ? money(d.minSubtotal) : "—"}
                      </Td>
                      <Td className="whitespace-nowrap text-muted">
                        {d.expiresAt ? formatDate(d.expiresAt) : "No expiry"}
                      </Td>
                      <Td align="end">
                        {d.timesUsed}
                        {d.usageLimit !== null ? (
                          <span className="text-faint"> / {d.usageLimit}</span>
                        ) : null}
                      </Td>
                      <Td align="end">
                        <Pill tone={DISCOUNT_STATE_TONE[state]}>
                          {DISCOUNT_STATE_LABEL[state]}
                        </Pill>
                      </Td>
                      <Td align="end">
                        <form action={deleteDiscountAction}>
                          <input type="hidden" name="code" value={d.code} />
                          <button
                            type="submit"
                            className="font-display text-[10.5px] uppercase tracking-[0.1em] text-faint hover:text-bad"
                          >
                            Delete
                          </button>
                        </form>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}

          <form
            action={saveDiscountAction}
            className="mt-6 space-y-4 border-t border-line pt-5"
          >
            <p className="font-display text-[11px] uppercase tracking-[0.14em] text-faint">
              Add or update a code
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Code" htmlFor="code" hint="Letters, numbers and hyphens.">
                <Input id="code" name="code" required placeholder="WELCOME10" />
              </Field>
              <Field label="Type" htmlFor="kind">
                <Select id="kind" name="kind" defaultValue="percent">
                  <option value="percent">Percentage off</option>
                  <option value="fixed">Fixed amount off (QAR)</option>
                  <option value="free_delivery">Free delivery</option>
                </Select>
              </Field>
              <Field
                label="Value"
                htmlFor="value"
                hint="Percent 1–90, or an amount in QAR. Ignored for free delivery."
              >
                <Input
                  id="value"
                  name="value"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue="10"
                  className="no-spinner"
                />
              </Field>
              <Field label="Minimum spend (QAR)" htmlFor="minSubtotal">
                <Input
                  id="minSubtotal"
                  name="minSubtotal"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue="0"
                  className="no-spinner"
                />
              </Field>
              <Field label="Expires" htmlFor="expiresAt" hint="Blank for no expiry.">
                <Input id="expiresAt" name="expiresAt" type="date" />
              </Field>
              <Field
                label="Usage limit"
                htmlFor="usageLimit"
                hint="Blank for unlimited."
              >
                <Input
                  id="usageLimit"
                  name="usageLimit"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Unlimited"
                  className="no-spinner"
                />
              </Field>
              <div className="flex items-end pb-1 sm:col-span-2">
                <Checkbox name="active" label="Active" defaultChecked />
              </div>
            </div>
            <Button type="submit">Save code</Button>
          </form>
        </Panel>

        <Panel
          title="Homepage promo banner"
          description="Replaces the default promo section copy. The link must be a path on this site."
        >
          <form action={saveBannerAction} className="space-y-4">
            <input type="hidden" name="id" value={activeBanner?.id ?? ""} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Headline" htmlFor="headline">
                <Input
                  id="headline"
                  name="headline"
                  required
                  defaultValue={activeBanner?.headline ?? ""}
                  placeholder="Your Car. Your Style. Your Upgrade."
                />
              </Field>
              <Field label="Subhead" htmlFor="subhead">
                <Input
                  id="subhead"
                  name="subhead"
                  defaultValue={activeBanner?.subhead ?? ""}
                />
              </Field>
              <Field label="Button label" htmlFor="ctaLabel">
                <Input
                  id="ctaLabel"
                  name="ctaLabel"
                  defaultValue={activeBanner?.ctaLabel ?? "Shop now"}
                />
              </Field>
              <Field label="Button link" htmlFor="ctaHref" hint="A path, e.g. /shop">
                <Input
                  id="ctaHref"
                  name="ctaHref"
                  defaultValue={activeBanner?.ctaHref ?? "/shop"}
                />
              </Field>
            </div>
            <Checkbox
              name="active"
              label="Show this banner on the homepage"
              defaultChecked={activeBanner?.active ?? false}
            />
            <Button type="submit">Save banner</Button>
          </form>
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel
            title="Merchandising"
            description="Set per product on the Products screen."
          >
            <dl className="space-y-2.5 text-[13px]">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted">Featured (homepage Trending)</dt>
                <dd className="font-display text-fg">{featured.length}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-muted">Best sellers (curated)</dt>
                <dd className="font-display text-fg">{bestSellers.length}</dd>
              </div>
            </dl>
            <p className="mt-4 text-[12px] leading-relaxed text-faint">
              Best Sellers is a hand-picked list. Units sold is counted from delivered
              orders and is 0 across the catalogue, so ranking by real sales is not
              possible yet — and inventing a ranking would be a false claim about what
              other customers bought.
            </p>
            <Link
              href="/admin/products"
              className="mt-4 inline-block font-display text-[11px] uppercase tracking-[0.14em] text-gold hover:underline"
            >
              Manage products →
            </Link>
          </Panel>

          <Panel
            title={`Newsletter (${subscribers.length})`}
            description="Collected from the storefront sign-up form."
          >
            {subscribers.length === 0 ? (
              <p className="text-[13px] text-muted">No subscribers yet.</p>
            ) : (
              <ul className="max-h-72 space-y-1.5 overflow-y-auto pe-1 text-[13px]">
                {subscribers
                  .slice()
                  .reverse()
                  .map((s) => (
                    <li
                      key={s.email}
                      className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate">{s.email}</span>
                        <span className="block text-[11px] text-faint">
                          {formatDate(s.subscribedAt)} · {s.locale.toUpperCase()}
                        </span>
                      </span>
                      <form action={removeSubscriberAction}>
                        <input type="hidden" name="email" value={s.email} />
                        <button
                          type="submit"
                          title="Remove subscriber"
                          className="shrink-0 font-display text-[10.5px] uppercase tracking-[0.1em] text-faint hover:text-bad"
                        >
                          Remove
                        </button>
                      </form>
                    </li>
                  ))}
              </ul>
            )}
            <p className="mt-4 text-[12px] leading-relaxed text-faint">
              No email provider is connected, so nothing can be sent from here yet.
              Export the list into a provider (Mailchimp, Klaviyo, Brevo) when you are
              ready to send.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
