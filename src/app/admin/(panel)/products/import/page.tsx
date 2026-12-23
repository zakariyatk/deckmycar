import Link from "next/link";
import type { Metadata } from "next";
import { CjPanel } from "@/components/admin/cj-panel";
import { ImportForm } from "@/components/admin/import-form";
import { Flash, PageHeader, Panel, Table, Td, Th } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/primitives";
import { internalProducts } from "@/lib/catalog";
import { sampleProductsVisible } from "@/lib/catalog-store";
import { isCjDropshippingConfigured, listImportedProducts } from "@/lib/db";
import { IMPORT_COLUMNS, ALLOWED_IMAGE_HOSTS } from "@/lib/import/products";
import { toggleSampleProductsAction } from "@/lib/admin/actions";
import { PRODUCTS } from "@/data/products";

export const metadata: Metadata = { title: "Import products" };

export default async function ImportProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ok = typeof params.ok === "string" ? params.ok : undefined;
  const err = typeof params.err === "string" ? params.err : undefined;

  const imported = await listImportedProducts();
  const [samplesOn, live] = await Promise.all([
    sampleProductsVisible(),
    internalProducts(),
  ]);

  return (
    <div>
      <PageHeader
        title="Import products"
        description="Load your real catalogue from a CSV or JSON file. Every row is checked before anything is written, and you see exactly what would change."
        actions={
          <>
            <a
              href="/api/admin/import-template"
              className={buttonClass("secondary", "sm")}
              download
            >
              Download CSV template
            </a>
            <Link href="/admin/products" className={buttonClass("ghost", "sm")}>
              Back to products
            </Link>
          </>
        }
      />

      <Flash ok={ok} err={err} />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Live catalogue" value={`${live.length} products`} />
        <Stat label="Imported" value={`${imported.length} products`} />
        <Stat
          label="Sample products"
          value={samplesOn ? `${PRODUCTS.length} shown` : `${PRODUCTS.length} hidden`}
        />
      </div>

      <section className="mb-6">
        <CjPanel
          configured={isCjDropshippingConfigured()}
          sandbox={process.env.CJ_SANDBOX !== "0"}
        />
      </section>

      <ImportForm sampleCount={PRODUCTS.length} />

      {/* Sample products switch */}
      <section className="mt-6">
        <Panel
          title="Sample products"
          description="The catalogue ships with sample products so the storefront can be built and demonstrated before real stock exists. They are marked as sample data and are never counted as real inventory."
        >
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
            <p className="max-w-xl text-[13px] leading-relaxed text-muted">
              {samplesOn
                ? `All ${PRODUCTS.length} sample products are live on the storefront. Hide them once your own catalogue is in, so customers only see what you can actually sell.`
                : `The ${PRODUCTS.length} sample products are hidden. Only imported products are on the storefront.`}
            </p>
            <form action={toggleSampleProductsAction}>
              <input type="hidden" name="show" value={samplesOn ? "" : "on"} />
              <button
                type="submit"
                className={buttonClass(samplesOn ? "secondary" : "primary", "md")}
                disabled={!samplesOn && imported.length === 0}
              >
                {samplesOn ? "Hide sample products" : "Show sample products"}
              </button>
            </form>
          </div>
          {!samplesOn && imported.length === 0 ? (
            <p className="border-t border-line px-5 py-3 text-[12.5px] text-warn">
              Nothing is imported yet, so the storefront catalogue is empty. Import
              products or switch the samples back on.
            </p>
          ) : null}
        </Panel>
      </section>

      {/* Column reference */}
      <section className="mt-6">
        <Panel
          title="Columns"
          description="Name, category and price are required. Everything else is optional — leave a column out entirely if you have nothing for it."
        >
          <Table>
            <thead>
              <tr>
                <Th>Column</Th>
                <Th>Required</Th>
                <Th>Notes</Th>
              </tr>
            </thead>
            <tbody>
              {IMPORT_COLUMNS.map((column) => (
                <tr key={column.key}>
                  <Td>
                    <code className="font-mono text-[12.5px] text-fg">{column.key}</code>
                  </Td>
                  <Td>
                    <span className="text-[12.5px] text-muted">
                      {column.required ? "Yes" : "—"}
                    </span>
                  </Td>
                  <Td>
                    <span className="text-[12.5px] text-muted">{column.note}</span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="space-y-3 border-t border-line px-5 py-4 text-[12.5px] leading-relaxed text-muted">
            <p>
              <strong className="text-fg">Lists</strong> — features, specs, images and
              vehicles hold several values in one cell, separated by{" "}
              <code className="font-mono text-fg">|</code>. Specs are written as{" "}
              <code className="font-mono text-fg">Label: Value</code>, vehicles as{" "}
              <code className="font-mono text-fg">Make Model YYYY-YYYY</code>.
            </p>
            <p>
              <strong className="text-fg">Images and video</strong> — the simplest place
              to keep them is this project. Drop files into{" "}
              <code className="font-mono text-fg">public/products/</code> and reference
              them as <code className="font-mono text-fg">/products/name.jpg</code>:
              local paths skip the allowed-hosts check entirely and cannot break when a
              supplier rotates a URL. An external image must be on a host listed in{" "}
              <code className="font-mono text-fg">next.config.ts</code> — currently{" "}
              {ALLOWED_IMAGE_HOSTS.join(" and ")} — or it imports fine and then fails to
              render. A product with no image shows branded placeholder artwork rather
              than a broken image.
            </p>
            <p>
              <strong className="text-fg">Video is a file, not a link.</strong> One{" "}
              <code className="font-mono text-fg">.mp4</code> or{" "}
              <code className="font-mono text-fg">.webm</code> per product, shown first
              in the gallery and never set to autoplay. A YouTube or TikTok link is
              rejected: embedding one would load a third-party player, and its tracking,
              onto every product page.
            </p>
            <p>
              <strong className="text-fg">Updates replace, they do not patch.</strong>{" "}
              A row whose id matches a product you imported before replaces that
              product outright, so a column you leave out is cleared rather than
              kept. Export, edit and re-import the whole row when you change one
              field.
            </p>
            <p>
              <strong className="text-fg">Supplier columns are private.</strong> Name,
              SKU, listing URL and landed cost are stored for your fulfilment and margin
              figures, and are stripped from everything the storefront sends to a
              browser.
            </p>
            <p>
              <strong className="text-fg">What cannot be imported.</strong> Units sold,
              ratings and reviews are refused rather than ignored: they are counted from
              real orders and real customers, so importing them would publish a figure
              the store cannot stand behind. A was-price is only accepted when it is
              higher than the selling price, and a product that claims to fit specific
              vehicles has to list them — compatibility is never inferred from a name or
              a category.
            </p>
          </div>
        </Panel>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-card px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.12em] text-faint">{label}</div>
      <div className="mt-1 text-[15px] text-fg">{value}</div>
    </div>
  );
}
