import type { ImportPlan, RowIssue } from "./products";

/* =========================================================================
   What the import screen is allowed to see
   -------------------------------------------------------------------------
   An import plan holds full Product records, supplier name, SKU, listing URL
   and landed cost included. The preview is a client component, so sending
   the plan to it as-is would put supplier data in the browser bundle.

   `serialisePlan` is the gate: it builds a row summary carrying only what
   the screen renders. Cost and margin are kept, because checking them is
   half the point of reviewing an import before it goes live, and this page
   is behind the admin session. The supplier's name, SKU and listing URL are
   not — nothing on this screen needs them.
   ========================================================================= */

export interface ImportRowSummary {
  row: number;
  action: "create" | "update";
  name: string;
  slug: string;
  category: string;
  brand: string;
  price: number;
  compareAtPrice: number | null;
  stock: string;
  /** How many image URLs the row carried. */
  images: number;
  fitment: string;
  costQar: number;
  /** price - cost. Null when no cost was given, so nothing is implied. */
  marginQar: number | null;
  warnings: string[];
}

export interface SerialisedPlan {
  rows: ImportRowSummary[];
  errors: RowIssue[];
  ignoredColumns: string[];
  totalRows: number;
  format: "csv" | "json";
  creating: number;
  updating: number;
  warningCount: number;
  /** Distinct rows that failed; a row can carry more than one error. */
  rejectedRows: number;
}

export interface ImportOutcomeSummary {
  created: number;
  updated: number;
  total: number;
  samplesHidden: boolean;
  warnings: number;
}

export interface ImportFormState {
  phase: "idle" | "preview" | "done";
  error?: string | null;
  /** The exact text the server read, echoed back so commit re-reads it. */
  document?: string;
  plan?: SerialisedPlan;
  outcome?: ImportOutcomeSummary;
}

export const IMPORT_IDLE: ImportFormState = { phase: "idle" };

export function serialisePlan(plan: ImportPlan): SerialisedPlan {
  return {
    rows: plan.prepared.map((row) => ({
      row: row.row,
      action: row.action,
      name: row.product.name,
      slug: row.product.slug,
      category: row.product.category,
      brand: row.product.brand,
      price: row.product.price,
      compareAtPrice: row.product.compareAtPrice,
      stock: row.product.stock,
      images: row.product.images.length,
      fitment: row.product.fitment.kind,
      costQar: row.product.supplier.costQar,
      marginQar:
        row.product.supplier.costQar > 0
          ? Math.round((row.product.price - row.product.supplier.costQar) * 100) / 100
          : null,
      warnings: row.warnings.map((w) => w.message),
    })),
    errors: plan.errors,
    ignoredColumns: plan.ignoredColumns,
    totalRows: plan.totalRows,
    format: plan.format,
    creating: plan.prepared.filter((r) => r.action === "create").length,
    updating: plan.prepared.filter((r) => r.action === "update").length,
    warningCount: plan.warnings.length,
    rejectedRows: new Set(plan.errors.map((e) => e.row)).size,
  };
}
