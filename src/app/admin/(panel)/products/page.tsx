import Link from "next/link";
import { internalProducts } from "@/lib/catalog";
import { listProductOverrides } from "@/lib/db";
import { CATEGORIES, categoryName } from "@/data/categories";
import { money } from "@/lib/format";
import { toggleProductFlagAction } from "@/lib/admin/actions";
import {
  Flash,
  PageHeader,
  Panel,
  Pill,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import { STOCK_LABEL } from "@/components/admin/order-meta";
import { buttonClass, cx } from "@/components/ui/primitives";
import type { StockStatus } from "@/lib/types";
import { appPath } from "@/lib/base-path";

export const dynamic = "force-dynamic";

const STOCK_TONE: Record<StockStatus, "ok" | "warn" | "bad" | "info"> = {
  in_stock: "ok",
  low_stock: "warn",
  out_of_stock: "bad",
  preorder: "info",
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const categoryParam = Array.isArray(sp.category) ? sp.category[0] : sp.category;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.toLowerCase().trim() ?? "";

  const overrides = await listProductOverrides();
  const everything = await internalProducts();
  let products = everything;

  if (categoryParam && CATEGORIES.some((c) => c.slug === categoryParam)) {
    products = products.filter((p) => p.category === categoryParam);
  }
  if (q) {
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.supplier.sku.toLowerCase().includes(q),
    );
  }

  return (
    <>
      <PageHeader
        title="Products"
        description="Supplier name, SKU, landed cost and margin are shown here only. The storefront is served from a stripped record that cannot carry them."
        actions={
          <Link href="/admin/products/import" className={buttonClass("primary", "sm")}>
            Import products
          </Link>
        }
      />

      <Flash
        ok={typeof sp.ok === "string" ? sp.ok : undefined}
        err={typeof sp.err === "string" ? sp.err : undefined}
      />

      <div className="mb-5 space-y-3">
        <form action={appPath("/admin/products")} className="flex gap-2">
          {categoryParam ? (
            <input type="hidden" name="category" value={categoryParam} />
          ) : null}
          <input
            name="q"
            defaultValue={q}
            placeholder="Search name, brand or supplier SKU"
            className="w-full max-w-sm rounded-lg border border-line-2 bg-ink-2 px-3 py-2.5 text-[13.5px] text-fg placeholder:text-faint outline-none focus:border-gold"
          />
          <button
            type="submit"
            className="rounded-lg border border-line-2 px-4 font-display text-[11px] uppercase tracking-[0.12em] text-muted hover:border-gold hover:text-gold"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          <Link
            href={q ? `/admin/products?q=${encodeURIComponent(q)}` : "/admin/products"}
            className={cx(
              "rounded-full border px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.1em]",
              !categoryParam
                ? "border-gold bg-gold/12 text-gold"
                : "border-line-2 text-muted hover:text-fg",
            )}
          >
            All
          </Link>
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/admin/products?category=${c.slug}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={cx(
                "rounded-full border px-3 py-1.5 font-display text-[11px] uppercase tracking-[0.1em]",
                categoryParam === c.slug
                  ? "border-gold bg-gold/12 text-gold"
                  : "border-line-2 text-muted hover:text-fg",
              )}
            >
              {c.name}
            </Link>
          ))}
        </div>
      </div>

      <Panel
        footer={
          <p className="text-[12px] text-faint">
            Showing {products.length} of {everything.length} products. Sample
            products are seeded source data; imported products came from a file you
            loaded. Edits to either are stored as overrides and can be reverted per
            product.
          </p>
        }
      >
        <Table>
          <thead>
            <tr>
              <Th>Product</Th>
              <Th>Category</Th>
              <Th>Supplier</Th>
              <Th align="end">Cost</Th>
              <Th align="end">Price</Th>
              <Th align="end">Margin</Th>
              <Th align="end">Stock</Th>
              <Th align="center">Featured</Th>
              <Th align="center">Best</Th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const margin = p.price - p.supplier.costQar;
              const marginPct = p.price > 0 ? (margin / p.price) * 100 : 0;
              const edited = Boolean(overrides[p.id]);
              return (
                <tr key={p.id} className="hover:bg-card-2/50">
                  <Td className="max-w-[260px]">
                    <Link
                      href={`/admin/products/${p.id}`}
                      className="block truncate hover:text-gold hover:underline"
                    >
                      {p.name}
                    </Link>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-faint">
                      {p.brand}
                      {p.isDemo ? (
                        <Pill tone="neutral">Sample</Pill>
                      ) : (
                        <Pill tone="ok">Imported</Pill>
                      )}
                      {edited ? <Pill tone="gold">Edited</Pill> : null}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap text-[12.5px] text-muted">
                    {categoryName(p.category)}
                  </Td>
                  <Td className="max-w-[150px]">
                    <span className="block truncate text-[12.5px]">{p.supplier.name}</span>
                    <span className="block truncate font-mono text-[11px] text-faint">
                      {p.supplier.sku}
                    </span>
                  </Td>
                  <Td align="end" className="whitespace-nowrap text-muted">
                    {money(p.supplier.costQar)}
                  </Td>
                  <Td align="end" className="whitespace-nowrap">
                    {money(p.price)}
                  </Td>
                  <Td
                    align="end"
                    className={cx(
                      "whitespace-nowrap",
                      marginPct < 20 ? "text-warn" : "text-ok",
                    )}
                  >
                    {money(margin)}
                    <span className="ms-1.5 text-[11px] text-faint">
                      {marginPct.toFixed(0)}%
                    </span>
                  </Td>
                  <Td align="end" className="whitespace-nowrap">
                    <Pill tone={STOCK_TONE[p.stock]}>{STOCK_LABEL[p.stock]}</Pill>
                  </Td>
                  <Td align="center">
                    <FlagToggle id={p.id} flag="featured" on={p.featured} />
                  </Td>
                  <Td align="center">
                    <FlagToggle id={p.id} flag="bestSeller" on={p.bestSeller} />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Panel>
    </>
  );
}

function FlagToggle({
  id,
  flag,
  on,
}: {
  id: string;
  flag: "featured" | "bestSeller";
  on: boolean;
}) {
  const label = flag === "featured" ? "featured" : "best seller";
  return (
    <form action={toggleProductFlagAction} className="inline">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="flag" value={flag} />
      <button
        type="submit"
        aria-label={on ? `Remove from ${label}` : `Add to ${label}`}
        title={on ? `Remove from ${label}` : `Add to ${label}`}
        className={cx(
          "h-6 w-6 rounded-full border text-[12px] leading-none transition",
          on
            ? "border-gold bg-gold text-ink"
            : "border-line-2 text-faint hover:border-gold hover:text-gold",
        )}
      >
        {on ? "✓" : "+"}
      </button>
    </form>
  );
}
