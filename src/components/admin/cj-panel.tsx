"use client";

import { useActionState } from "react";
import { cjPanelAction, refreshSupplierReviewsAction } from "@/lib/admin/actions";
import { CJ_PANEL_IDLE, type CjPanelState } from "@/lib/suppliers/cj/state";
import { CATEGORIES } from "@/data/categories";
import { Button } from "@/components/ui/primitives";
import { Field, Input, Panel, Select, Table, Td, Textarea, Th } from "./ui";

/* =========================================================================
   CJdropshipping panel
   -------------------------------------------------------------------------
   Search CJ, pick a product, and get back an import document. It does not
   write anything: the prepared row goes into the ordinary import preview
   below it, through the ordinary validator, committed by the ordinary
   button. A supplier gets no shortcut past the checks.
   ========================================================================= */

function money(n: number | null, suffix = "QAR"): string {
  if (n === null) return "—";
  return `${n.toLocaleString("en-QA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${suffix}`;
}

export function CjPanel({
  configured,
  sandbox,
}: {
  configured: boolean;
  sandbox: boolean;
}) {
  const [state, action, pending] = useActionState<CjPanelState, FormData>(
    cjPanelAction,
    CJ_PANEL_IDLE,
  );

  if (!configured) {
    return (
      <Panel
        title="CJdropshipping"
        description="Search a supplier catalogue and import straight into your products."
      >
        <div className="space-y-3 px-5 py-5 text-[13px] leading-relaxed text-muted">
          <p>
            Not connected. Create an API key in My CJ → Authorization → API, set it as{" "}
            <code className="font-mono text-fg">CJ_API_KEY</code> in the server
            environment, and restart the app.
          </p>
          <p>
            Until then nothing changes: products are added by CSV and supplier orders
            are placed by hand. The store does not pretend otherwise anywhere a
            customer can see.
          </p>
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      title="CJdropshipping"
      description={
        sandbox
          ? "Connected in sandbox mode. Product data is real; orders placed at CJ are not fulfilled."
          : "Connected in LIVE mode. Orders created at CJ are real, though always unpaid until someone pays them in My CJ."
      }
    >
      <div className="space-y-5 px-5 py-5">
        {state.error ? (
          <div
            role="alert"
            className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-[13px] text-bad"
          >
            {state.error}
          </div>
        ) : null}
        {state.notice ? (
          <div
            role="status"
            className="rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-[13px] text-ok"
          >
            {state.notice}
          </div>
        ) : null}

        <form
          action={refreshSupplierReviewsAction}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-2 bg-ink-2 px-4 py-3"
        >
          <p className="max-w-[46ch] text-[12.5px] leading-relaxed text-muted">
            Fetch the reviews on each supplier listing and store them. They appear on
            the product page in their own section, after your own, labelled with the
            country and year. One call per product with a pause between, so a full
            catalogue takes a minute.
          </p>
          <Button type="submit" variant="ghost" size="sm">
            Refresh supplier reviews
          </Button>
        </form>

        <form
          action={action}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-2 bg-ink-2 px-4 py-3"
        >
          <input type="hidden" name="intent" value="sync" />
          <input type="hidden" name="category" value="car-electronics" />
          <p className="max-w-[46ch] text-[12.5px] leading-relaxed text-muted">
            Re-check what CJ charges and what it has. Stock and supplier cost are
            updated; your selling prices are never touched.
          </p>
          <Button type="submit" variant="ghost" size="sm" disabled={pending}>
            {pending ? "Checking…" : "Sync from CJ"}
          </Button>
        </form>

        {state.phase === "synced" && state.sync ? (
          <div className="space-y-3">
            {state.sync.underwater > 0 ? (
              <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-[13px] leading-relaxed text-bad">
                {state.sync.underwater} product
                {state.sync.underwater === 1 ? " now costs" : "s now cost"} more to buy and
                ship than you are charging. Your prices were left alone — that is your
                decision — but selling at these prices loses money on every order.
              </div>
            ) : null}

            {state.sync.rows.length > 0 ? (
              <div className="overflow-auto rounded-xl border border-line">
                <Table>
                  <thead>
                    <tr>
                      <Th>Product</Th>
                      <Th align="end">Cost was</Th>
                      <Th align="end">Cost now</Th>
                      <Th align="end">Your price</Th>
                      <Th>Stock</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.sync.rows.map((row) => (
                      <tr key={row.name}>
                        <Td>
                          <div className={row.underwater ? "text-bad" : "text-fg"}>
                            {row.name}
                          </div>
                          {row.note ? (
                            <div className="mt-0.5 text-[11.5px] leading-snug text-warn">
                              {row.note}
                            </div>
                          ) : null}
                          {!row.found ? (
                            <div className="mt-0.5 text-[11.5px] text-bad">
                              Not found at CJ.
                            </div>
                          ) : null}
                        </Td>
                        <Td align="end" className="whitespace-nowrap text-muted">
                          {money(row.costBefore)}
                        </Td>
                        <Td align="end" className="whitespace-nowrap">
                          {row.costAfter === null ? "—" : money(row.costAfter)}
                        </Td>
                        <Td align="end" className="whitespace-nowrap text-muted">
                          {money(row.price)}
                        </Td>
                        <Td className="whitespace-nowrap text-[12px]">
                          {row.stockAfter && row.stockAfter !== row.stockBefore ? (
                            <>
                              <span className="text-faint">{row.stockBefore}</span> →{" "}
                              <span className="text-fg">{row.stockAfter}</span>
                            </>
                          ) : (
                            <span className="text-faint">{row.stockBefore}</span>
                          )}
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : null}
          </div>
        ) : null}

        <form action={action} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end">
          <input type="hidden" name="intent" value="search" />
          <Field label="Search CJ's catalogue" htmlFor="cj-keyword">
            <Input
              id="cj-keyword"
              name="keyword"
              defaultValue={state.keyword ?? ""}
              placeholder="dash cam"
              required
            />
          </Field>
          <Field
            label="Import into"
            htmlFor="cj-category"
            hint="CJ's categories are not yours."
          >
            <Select id="cj-category" name="category" defaultValue={state.category ?? ""} required>
              <option value="">Choose…</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary" size="md" disabled={pending}>
            {pending ? "Searching…" : "Search"}
          </Button>
        </form>

        {state.phase === "results" && state.results ? (
          state.results.length === 0 ? (
            <p className="text-[13px] leading-relaxed text-muted">
              {state.totalRecords && state.totalRecords > 0 ? (
                <>
                  CJ reports {state.totalRecords} matches for “{state.keyword}” but
                  returned no rows this code could read. That is a bug here, not a bad
                  search — please report it rather than trying another term.
                </>
              ) : (
                <>
                  CJ returned nothing for “{state.keyword}”. Try a broader term — their
                  catalogue indexes supplier wording, so “camera” often finds what “dash
                  cam” misses.
                </>
              )}
            </p>
          ) : (
            <form action={action} className="space-y-3">
              <input type="hidden" name="intent" value="prepare" />
              <input type="hidden" name="keyword" value={state.keyword ?? ""} />
              <input type="hidden" name="category" value={state.category ?? ""} />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[12.5px] text-muted">
                  Tick what is worth having, then prepare them together. Stock and a
                  shipping quote are fetched per product, so a long list takes a moment.
                </p>
                <Button type="submit" variant="secondary" size="sm" disabled={pending}>
                  {pending ? "Preparing…" : "Prepare selected"}
                </Button>
              </div>

            <div className="max-h-[460px] overflow-auto rounded-xl border border-line">
              <Table>
                <thead>
                  <tr>
                    <Th>Take</Th>
                    <Th>Product</Th>
                    <Th align="end">CJ price</Th>
                    <Th align="end">Suggested</Th>
                    <Th align="end">Stock</Th>
                  </tr>
                </thead>
                <tbody>
                  {state.results.map((hit) => (
                    <tr key={hit.pid}>
                      <Td>
                        <input
                          type="checkbox"
                          name="pid"
                          value={hit.pid}
                          // Products CJ has none of are left unticked: they
                          // would import as out of stock and sell nothing.
                          defaultChecked={(hit.inventory ?? 0) > 0}
                          className="size-4 accent-gold"
                          aria-label={`Prepare ${hit.name}`}
                        />
                        <input
                          type="hidden"
                          name="stockFor"
                          value={`${hit.pid}:${hit.inventory ?? ""}`}
                        />
                      </Td>
                      <Td>
                        <div className="text-fg">{hit.name || "(untitled)"}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-faint">{hit.sku}</div>
                      </Td>
                      <Td align="end" className="whitespace-nowrap text-muted">
                        {money(hit.supplierPrice, "")}
                      </Td>
                      <Td align="end" className="whitespace-nowrap">
                        {money(hit.priceQar)}
                      </Td>
                      <Td align="end" className="whitespace-nowrap text-muted">
                        {hit.inventory ?? "—"}
                      </Td>

                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            </form>
          )
        ) : null}

        {state.phase === "prepared" && state.document ? (
          <div className="space-y-3 rounded-xl border border-gold/30 bg-gold/5 p-4">
            <p className="text-[13px] text-fg">
              Copy this into the paste box below, then press “Check this file”. Edit the
              title, description and specs first — they are the difference between your
              listing and everyone else&apos;s.
            </p>
            {state.notes?.length ? (
              <ul className="space-y-1">
                {state.notes.map((note, i) => (
                  <li key={i} className="text-[12px] leading-snug text-warn">
                    {note}
                  </li>
                ))}
              </ul>
            ) : null}
            {state.reviews?.length ? (
              <div className="space-y-2 rounded-lg border border-line bg-bg/40 p-3">
                <p className="text-[12px] leading-snug text-muted">
                  <span className="text-fg">What buyers of the supplier&apos;s listing said.</span>{" "}
                  Not your customers: they bought the original product, in other countries
                  and other years, and none of this reaches the storefront. It is here so a
                  bad product can be spotted before you stock it. Worst first.
                </p>
                {state.reviews.map((r) => (
                  <div
                    key={r.name}
                    className="border-t border-line pt-2 first:border-0 first:pt-0"
                  >
                    <p className="text-[12.5px] text-fg">
                      {r.name.slice(0, 60)}
                      <span className="text-muted">
                        {" \u2014 "}
                        {r.average !== null ? `${r.average.toFixed(1)}/5` : "no score"} from{" "}
                        {r.count} {r.count === 1 ? "review" : "reviews"}
                        {r.unhappyPercent !== null && r.unhappyPercent > 0
                          ? `, ${r.unhappyPercent}% at three stars or below`
                          : ""}
                      </span>
                    </p>
                    {r.lowest.length ? (
                      <ul className="mt-1 space-y-0.5">
                        {r.lowest.map((c, i) => (
                          <li key={i} className="text-[12px] leading-snug text-warn">
                            {c.score}
                            {"\u2605 "}
                            {c.country} {c.year} {"\u2014"} &ldquo;{c.text}&rdquo;
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-0.5 text-[12px] text-muted">
                        Nothing at three stars or below.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : null}
            <Textarea
              readOnly
              rows={10}
              value={state.document}
              spellCheck={false}
              className="font-mono text-[12px]"
              onFocus={(e) => e.currentTarget.select()}
            />
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
