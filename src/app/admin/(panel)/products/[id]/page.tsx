import Link from "next/link";
import { notFound } from "next/navigation";
import { internalProductById } from "@/lib/catalog";
import { listProductOverrides } from "@/lib/db";
import { baseProductById } from "@/lib/catalog-store";
import { categoryName } from "@/data/categories";
import { money, formatDate } from "@/lib/format";
import {
  deleteImportedProductAction,
  resetProductAction,
  saveProductAction,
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
  Textarea,
} from "@/components/admin/ui";
import { STOCK_LABEL } from "@/components/admin/order-meta";
import { Button, Notice } from "@/components/ui/primitives";
import type { StockStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const STOCKS: StockStatus[] = ["in_stock", "low_stock", "out_of_stock", "preorder"];

export default async function AdminProductEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;

  // `internalProductById` returns the record with admin overrides applied —
  // what the storefront actually serves. `base` is the untouched record it
  // was built from, seeded or imported, so the page can show what a reset
  // would restore.
  const [product, base] = await Promise.all([
    internalProductById(id),
    baseProductById(id),
  ]);
  if (!product || !base) notFound();

  const overrides = await listProductOverrides();
  const edited = Boolean(overrides[id]);

  const margin = product.price - product.supplier.costQar;
  const marginPct = product.price > 0 ? (margin / product.price) * 100 : 0;

  return (
    <>
      <PageHeader
        title={product.name}
        description={`${product.brand} · ${categoryName(product.category)} · listed ${formatDate(product.listedAt)}`}
        actions={
          <>
            <Link
              href={`/product/${product.slug}`}
              target="_blank"
              className="font-display text-[11px] uppercase tracking-[0.14em] text-muted hover:text-gold"
            >
              View on store ↗
            </Link>
            <Link
              href="/admin/products"
              className="font-display text-[11px] uppercase tracking-[0.14em] text-muted hover:text-gold"
            >
              ← All products
            </Link>
          </>
        }
      />

      <Flash
        ok={typeof sp.ok === "string" ? sp.ok : undefined}
        err={typeof sp.err === "string" ? sp.err : undefined}
      />

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title="Merchandising"
          description="Saved as an override on top of the seeded record. The storefront updates as soon as you save."
        >
          <form action={saveProductAction} className="space-y-4">
            <input type="hidden" name="id" value={product.id} />

            <Field label="Product name" htmlFor="name">
              <Input id="name" name="name" defaultValue={product.name} required />
            </Field>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Price (QAR)" htmlFor="price">
                <Input
                  id="price"
                  name="price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={product.price}
                  required
                  className="no-spinner"
                />
              </Field>
              <Field
                label="Was-price (QAR)"
                htmlFor="compareAtPrice"
                hint="Only if it genuinely sold at this price."
              >
                <Input
                  id="compareAtPrice"
                  name="compareAtPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={product.compareAtPrice ?? ""}
                  placeholder="None"
                  className="no-spinner"
                />
              </Field>
              <Field label="Stock" htmlFor="stock">
                <Select id="stock" name="stock" defaultValue={product.stock}>
                  {STOCKS.map((s) => (
                    <option key={s} value={s}>
                      {STOCK_LABEL[s]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field
              label="Short description"
              htmlFor="shortDescription"
              hint="Shown on cards and in search results."
            >
              <Textarea
                id="shortDescription"
                name="shortDescription"
                defaultValue={product.shortDescription}
                rows={2}
              />
            </Field>

            <Field label="Full description" htmlFor="description">
              <Textarea
                id="description"
                name="description"
                defaultValue={product.description}
                rows={6}
              />
            </Field>

            <Field
              label="Images"
              htmlFor="images"
              hint="One per line, or separated by |. Use /products/name.jpg for files in public/products, or an https URL on a host listed in next.config.ts."
            >
              <Textarea
                id="images"
                name="images"
                defaultValue={product.images.join("\n")}
                rows={3}
                spellCheck={false}
                className="font-mono text-[12.5px]"
                placeholder="/products/aurora-carplay-1.jpg"
              />
            </Field>

            <Field
              label="Video"
              htmlFor="video"
              hint="One .mp4 or .webm file, shown first in the gallery. Not a YouTube link — the page plays the file itself."
            >
              <Input
                id="video"
                name="video"
                defaultValue={product.video ?? ""}
                spellCheck={false}
                className="font-mono text-[12.5px]"
                placeholder="/products/aurora-carplay.mp4"
              />
            </Field>

            <div className="space-y-2.5 rounded-xl border border-line-2 bg-ink-2 px-4 py-3.5">
              <Checkbox
                name="featured"
                label="Featured"
                hint="Appears in Trending Products on the homepage."
                defaultChecked={product.featured}
              />
              <Checkbox
                name="bestSeller"
                label="Best seller"
                hint="Best Sellers is curated by hand. Units sold is a real figure and is 0 until the product actually sells, so it cannot drive this list yet."
                defaultChecked={product.bestSeller}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit">Save product</Button>
            </div>
          </form>

          {edited ? (
            <form action={resetProductAction} className="mt-4 border-t border-line pt-4">
              <input type="hidden" name="id" value={product.id} />
              <p className="mb-2.5 text-[12.5px] text-muted">
                This product has admin edits. Reverting restores the seeded values:{" "}
                {money(base.price)}, {STOCK_LABEL[base.stock].toLowerCase()}.
              </p>
              <Button type="submit" variant="danger" size="sm">
                Revert to seeded values
              </Button>
            </form>
          ) : null}

          {!product.isDemo ? (
            <form
              action={deleteImportedProductAction}
              className="mt-4 border-t border-line pt-4"
            >
              <input type="hidden" name="id" value={product.id} />
              <p className="mb-2.5 text-[12.5px] text-muted">
                This product was imported, not seeded. Deleting removes it from the
                catalogue. Orders that already contain it keep their own copy of the
                name and price, so past orders are unaffected.
              </p>
              <Button type="submit" variant="danger" size="sm">
                Delete this product
              </Button>
            </form>
          ) : null}
        </Panel>

        <div className="space-y-5">
          <Panel
            title="Supplier"
            description="Internal only. Never serialised into a storefront response."
          >
            <dl className="space-y-2.5 text-[13px]">
              <Row label="Supplier" value={product.supplier.name} />
              <Row label="SKU" value={product.supplier.sku} mono />
              <Row label="Landed cost" value={money(product.supplier.costQar)} />
              <Row
                label="Dispatch window"
                value={
                  product.supplier.leadTimeDays
                    ? `${product.supplier.leadTimeDays} days (supplier's own figure)`
                    : "Not stated by the supplier"
                }
              />
            </dl>

            {product.supplier.url ? (
              <a
                href={product.supplier.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="mt-4 inline-block break-all text-[12px] text-gold hover:underline"
              >
                Supplier listing ↗
              </a>
            ) : (
              <p className="mt-4 text-[12px] text-faint">No supplier listing URL on file.</p>
            )}

            <div className="mt-5 border-t border-line pt-4">
              <p className="font-display text-[10.5px] uppercase tracking-[0.14em] text-faint">
                Margin at current price
              </p>
              <p className="mt-1.5 font-display text-[22px] text-gold">
                {money(margin)}
                <span className="ms-2 text-[13px] text-muted">
                  {marginPct.toFixed(1)}%
                </span>
              </p>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">
                Before delivery, payment fees and returns.
              </p>
            </div>
          </Panel>

          <Panel title="Fitment">
            {product.fitment.kind === "universal" ? (
              <>
                <Pill tone="ok">Universal fit</Pill>
                <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
                  {product.fitment.note ?? "No further note from the supplier."}
                </p>
              </>
            ) : product.fitment.kind === "vehicle_specific" ? (
              <>
                <Pill tone="info">Vehicle specific</Pill>
                <ul className="mt-2.5 space-y-1 text-[12.5px] text-muted">
                  {product.fitment.vehicles.map((v, i) => (
                    <li key={i}>
                      {v.make} {v.model} ({v.yearFrom}–{v.yearTo})
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <Pill tone="warn">Not specified</Pill>
                <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">
                  The supplier has not stated what this fits. The product page says so
                  plainly and invites the customer to ask, rather than guessing on their
                  behalf. Fitment is not editable here on purpose — it must come from the
                  supplier&apos;s own specification.
                </p>
              </>
            )}
          </Panel>

          {product.isDemo ? (
            <Notice tone="warn" title="Sample product">
              This is seeded development data, not real inventory. Confirm the supplier,
              cost and specification before selling it. The storefront marks the whole
              catalogue as sample data while <em>Demo catalogue</em> is on in Settings.
            </Notice>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className={mono ? "text-end font-mono text-[12px] text-fg" : "text-end text-fg"}>
        {value}
      </dd>
    </div>
  );
}
