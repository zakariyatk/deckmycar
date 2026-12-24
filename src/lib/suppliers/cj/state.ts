import type { CjReviewDigest } from "./types";
import type { CategorySlug } from "@/lib/types";

/* =========================================================================
   What the CJ panel in the admin is allowed to see
   -------------------------------------------------------------------------
   The same gate as the import plan: a client component renders this, so it
   carries only what the screen shows. No access token, no raw CJ payload.

   Supplier cost and the suggested price are included — this is an
   admin-only screen, and judging a product without seeing its margin is
   the whole difficulty of sourcing.
   ========================================================================= */

export interface CjSearchHit {
  pid: string;
  name: string;
  sku: string;
  image: string | null;
  /** CJ's own price, in CJ's currency, before conversion. */
  supplierPrice: number | null;
  /** Suggested selling price in QAR: cost × fx × markup. A starting point. */
  priceQar: number | null;
  inventory: number | null;
}

/** One line of a sync report, as the screen shows it. */
export interface CjSyncRow {
  name: string;
  found: boolean;
  costBefore: number;
  costAfter: number | null;
  stockBefore: string;
  stockAfter: string | null;
  price: number;
  underwater: boolean;
  note: string | null;
}

export interface CjPanelState {
  phase: "idle" | "results" | "prepared" | "synced";
  error?: string | null;
  notice?: string | null;
  keyword?: string;
  category?: CategorySlug;
  results?: CjSearchHit[];
  /** What CJ said it matched, which may exceed what it returned. */
  totalRecords?: number | null;
  /**
   * A prepared product as an import document, ready for the ordinary
   * preview. Held as text because that is exactly what the operator would
   * otherwise have typed.
   */
  document?: string;
  /** Things worth knowing about the prepared row before importing it. */
  notes?: string[];
  /**
   * What buyers of the supplier's listing said. Shown to the operator at
   * the moment of deciding whether to stock something, and nowhere else.
   */
  reviews?: CjReviewDigest[];
  /** What a sync found and applied. */
  sync?: {
    checked: number;
    changed: number;
    underwater: number;
    missing: number;
    rows: CjSyncRow[];
  };
}

export const CJ_PANEL_IDLE: CjPanelState = { phase: "idle" };
