"use client";

import { useActionState, useState } from "react";
import { importProductsAction } from "@/lib/admin/actions";
import { IMPORT_IDLE, type ImportFormState } from "@/lib/import/plan";
import Link from "next/link";
import { Button, buttonClass, cx } from "@/components/ui/primitives";
import { Checkbox, Field, Panel, Pill, Table, Td, Textarea, Th } from "./ui";

/* =========================================================================
   Product importer
   -------------------------------------------------------------------------
   Two steps on purpose. The first validates and reports; nothing is written
   until the operator has seen what a file would do and pressed import. The
   document itself is carried through the form so the server re-reads it on
   commit rather than trusting a plan the browser could have edited.
   ========================================================================= */

function money(n: number): string {
  return `${n.toLocaleString("en-QA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} QAR`;
}

export function ImportForm({ sampleCount }: { sampleCount: number }) {
  // Remounting the flow is how "import another file" starts over:
  // useActionState has no reset, and a fresh mount is clearer than carrying
  // a second flag that has to be cleared on every later submit.
  const [generation, setGeneration] = useState(0);
  return (
    <ImportFlow
      key={generation}
      sampleCount={sampleCount}
      onStartOver={() => setGeneration((g) => g + 1)}
    />
  );
}

function ImportFlow({
  sampleCount,
  onStartOver,
}: {
  sampleCount: number;
  onStartOver: () => void;
}) {
  const [state, action, pending] = useActionState<ImportFormState, FormData>(
    importProductsAction,
    IMPORT_IDLE,
  );
  const [fileName, setFileName] = useState("");

  if (state.phase === "done" && state.outcome) {
    const { created, updated, total, samplesHidden, warnings } = state.outcome;
    return (
      <Panel title="Import finished">
        <div className="space-y-4 px-5 py-5 text-[13.5px] leading-relaxed text-fg">
          <p>
            <strong className="text-accent">{created}</strong> product
            {created === 1 ? "" : "s"} added
            {updated > 0 ? (
              <>
                , <strong className="text-accent">{updated}</strong> updated
              </>
            ) : null}
            . Your catalogue now holds {total} imported product
            {total === 1 ? "" : "s"}.
          </p>
          {samplesHidden ? (
            <p className="text-muted">
              The {sampleCount} sample products are hidden from the storefront. They
              are not deleted — you can bring them back from this screen.
            </p>
          ) : null}
          {warnings > 0 ? (
            <p className="text-muted">
              {warnings} warning{warnings === 1 ? "" : "s"} were noted. Nothing was
              blocked, but it is worth reading them before you launch.
            </p>
          ) : null}
          <p className="text-muted">
            The storefront banner still marks this catalogue as sample data. Turn
            that off in Settings once everything here is real.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/admin/products" className={buttonClass("primary", "md")}>
              View products
            </Link>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onStartOver}
            >
              Import another file
            </Button>
          </div>
        </div>
      </Panel>
    );
  }

  const plan = state.plan;

  return (
    <div className="space-y-6">
      {state.error ? (
        <div
          role="alert"
          className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-[13px] text-bad"
        >
          {state.error}
        </div>
      ) : null}

      {/* Step 1: choose a document */}
      <form action={action}>
        <input type="hidden" name="intent" value="preview" />
        <Panel
          title="1. Choose your file"
          description="CSV or JSON, up to 2 MB. Nothing is written until you review what it would do."
        >
          <div className="space-y-5 px-5 py-5">
            <Field label="Upload a file" hint="A .csv exported from a spreadsheet, or a .json file.">
              <input
                type="file"
                name="file"
                accept=".csv,.json,text/csv,application/json,text/plain"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
                className="block w-full cursor-pointer rounded-xl border border-line bg-bg2 px-3 py-2.5 text-[13px] text-fg file:me-3 file:rounded-lg file:border-0 file:bg-line file:px-3 file:py-1.5 file:text-[12.5px] file:text-fg hover:border-line-2"
              />
            </Field>

            {fileName ? (
              <p className="text-[12.5px] text-muted">Selected: {fileName}</p>
            ) : null}

            <Field
              label="Or paste it here"
              hint="Used only when no file is chosen. Paste the CSV text or a JSON array."
            >
              <Textarea
                name="pasted"
                rows={6}
                spellCheck={false}
                placeholder={"name,category,price\nAurora CarPlay Screen,car-electronics,749"}
                className="font-mono text-[12.5px]"
              />
            </Field>

            <Button type="submit" variant="primary" size="md" disabled={pending}>
              {pending ? "Checking…" : "Check this file"}
            </Button>
          </div>
        </Panel>
      </form>

      {/* Step 2: the plan */}
      {plan ? (
        <form action={action}>
          <input type="hidden" name="intent" value="commit" />
          <input type="hidden" name="document" value={state.document ?? ""} />

          <Panel
            title="2. What this file would do"
            description={`${plan.totalRows} row${plan.totalRows === 1 ? "" : "s"} read from ${plan.format.toUpperCase()}. ${plan.creating} to add, ${plan.updating} to update, ${plan.rejectedRows} rejected.`}
          >
            {plan.errors.length > 0 ? (
              <div className="border-b border-line bg-bad/5 px-5 py-4">
                <h3 className="text-[13px] font-medium text-bad">
                  {plan.rejectedRows} row{plan.rejectedRows === 1 ? "" : "s"} cannot be
                  imported
                </h3>
                <p className="mt-1 text-[12.5px] text-muted">
                  Fix these in your file and upload it again. Nothing is imported while
                  any row is broken, so you never end up with half a catalogue.
                </p>
                <ul className="mt-3 space-y-1.5">
                  {plan.errors.slice(0, 40).map((issue, i) => (
                    <li key={i} className="text-[12.5px] leading-relaxed text-fg">
                      <span className="text-muted">Row {issue.row}</span>
                      {issue.column ? (
                        <span className="text-muted"> · {issue.column}</span>
                      ) : null}
                      {" — "}
                      {issue.message}
                    </li>
                  ))}
                  {plan.errors.length > 40 ? (
                    <li className="text-[12.5px] text-muted">
                      …and {plan.errors.length - 40} more.
                    </li>
                  ) : null}
                </ul>
              </div>
            ) : null}

            {plan.ignoredColumns.length > 0 ? (
              <div className="border-b border-line px-5 py-3 text-[12.5px] text-muted">
                Columns the importer does not use, left untouched:{" "}
                <span className="text-fg">{plan.ignoredColumns.join(", ")}</span>
              </div>
            ) : null}

            {plan.rows.length > 0 ? (
              <div className="max-h-[540px] overflow-auto">
                <Table>
                  <thead>
                    <tr>
                      <Th>Row</Th>
                      <Th>Product</Th>
                      <Th>Category</Th>
                      <Th align="end">Price</Th>
                      <Th align="end">Margin</Th>
                      <Th>Fitment</Th>
                      <Th align="end">Action</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.rows.map((row) => (
                      <tr key={row.row} className="align-top">
                        <Td>
                          <span className="text-muted">{row.row}</span>
                        </Td>
                        <Td>
                          <div className="font-medium text-fg">{row.name}</div>
                          <div className="mt-0.5 text-[12px] text-muted">
                            /{row.slug} · {row.brand} · {row.images} image
                            {row.images === 1 ? "" : "s"}
                          </div>
                          {row.warnings.length > 0 ? (
                            <ul className="mt-1.5 space-y-1">
                              {row.warnings.map((w, i) => (
                                <li key={i} className="text-[12px] leading-snug text-warn">
                                  {w}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </Td>
                        <Td>
                          <span className="text-[12.5px] text-muted">{row.category}</span>
                        </Td>
                        <Td align="end">
                          <div>{money(row.price)}</div>
                          {row.compareAtPrice !== null ? (
                            <div className="text-[12px] text-muted line-through">
                              {money(row.compareAtPrice)}
                            </div>
                          ) : null}
                        </Td>
                        <Td align="end">
                          {row.marginQar === null ? (
                            <span className="text-[12.5px] text-muted">No cost given</span>
                          ) : (
                            <span
                              className={cx(
                                "text-[12.5px]",
                                row.marginQar <= 0 ? "text-bad" : "text-fg",
                              )}
                            >
                              {money(row.marginQar)}
                            </span>
                          )}
                        </Td>
                        <Td>
                          <span className="text-[12.5px] text-muted">
                            {row.fitment.replace(/_/g, " ")}
                          </span>
                        </Td>
                        <Td align="end">
                          <Pill tone={row.action === "create" ? "ok" : "warn"}>
                            {row.action === "create" ? "New" : "Update"}
                          </Pill>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : null}

            {plan.rows.length > 0 && plan.errors.length === 0 ? (
              <div className="space-y-4 border-t border-line px-5 py-5">
                <Field
                  label="How should these be applied?"
                  hint="Replace is the safe way to undo a bad import: fix the file and import it again."
                >
                  <div className="space-y-2">
                    <label className="flex items-start gap-2.5 text-[13px] text-fg">
                      <input
                        type="radio"
                        name="mode"
                        value="merge"
                        defaultChecked
                        className="mt-0.5 accent-[#D9A441]"
                      />
                      <span>
                        Add to what is already imported
                        <span className="block text-[12px] text-muted">
                          Rows with an id you have imported before replace that product.
                        </span>
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 text-[13px] text-fg">
                      <input
                        type="radio"
                        name="mode"
                        value="replace"
                        className="mt-0.5 accent-[#D9A441]"
                      />
                      <span>
                        Make this file the whole imported catalogue
                        <span className="block text-[12px] text-muted">
                          Imported products not in this file are removed. Sample products
                          and your orders are untouched.
                        </span>
                      </span>
                    </label>
                  </div>
                </Field>

                {sampleCount > 0 ? (
                  <Checkbox
                    name="removeSamples"
                    label={`Hide the ${sampleCount} sample products from the storefront`}
                    hint="They stay in the project and can be switched back on from this screen."
                  />
                ) : null}

                <Button type="submit" variant="primary" size="md" disabled={pending}>
                  {pending
                    ? "Importing…"
                    : `Import ${plan.rows.length} product${plan.rows.length === 1 ? "" : "s"}`}
                </Button>
              </div>
            ) : null}
          </Panel>
        </form>
      ) : null}
    </div>
  );
}
