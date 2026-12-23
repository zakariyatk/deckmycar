import type { CategorySlug } from "@/lib/types";
import type { RawRow } from "@/lib/import/parse";
import type { CjProductDetail, CjVariant } from "./types";

/* =========================================================================
   CJ product → import row
   -------------------------------------------------------------------------
   Deliberately produces the same `RawRow` shape the CSV parser produces, so
   a CJ import runs through `buildImportPlan` exactly like a typed file. One
   validator, one set of rules, one place where a bad product is refused.

   Three things this mapper will not do:

   - **Guess a category.** CJ's taxonomy is not ours. The operator picks
     one; the row is invalid without it, and that is correct.
   - **Guess fitment.** CJ returns no vehicle compatibility, so every row
     is `unspecified`. Inferring "fits Land Cruiser" from a product title
     is how customers end up with parts that do not fit.
   - **Invent a was-price.** No `compare_at_price` is ever emitted. A
     discount has to come from a price the shop actually charged.

   Currency: CJ quotes in the account's currency, normally USD, while the
   shop sells in QAR. The rate is a number you set, not a live feed — see
   `convertToQar`.
   ========================================================================= */

export interface CjMapOptions {
  /** The operator's choice. CJ cannot tell us this. */
  category: CategorySlug;
  /** Multiplier from CJ's currency to QAR. 1 when the account bills in QAR. */
  fxRate: number;
  /** Selling price as a multiple of landed cost, e.g. 2.6. */
  markup: number;
  /** Brand to use when CJ gives no usable one. */
  fallbackBrand: string;
  /** Which variant to list, when a product has several. */
  variantVid?: string;
  /**
   * Stock from a source the detail response does not carry: CJ's stock
   * endpoint, or the figure the catalogue listing showed. Null means
   * nobody could tell us.
   */
  knownStock?: number | null;
  /**
   * CJ's shipping quote for one unit to Qatar, already in QAR. Added to
   * the item price to give the landed cost, which is the only figure a
   * selling price should be built on.
   */
  freightQar?: number | null;
  /** How CJ described that shipping, for the note. */
  freightMethod?: string | null;
}

/** Rounds to 2dp, the way money should be. */
function money(n: number): number {
  return Math.round(n * 100) / 100;
}

function toNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : null;
}

/**
 * CJ's `sellPrice` is sometimes a single number and sometimes a range such
 * as "12.50 -- 18.90". A range means the price depends on the variant, so
 * the low end is the only honest figure to start from, and the operator
 * sees it before anything is listed.
 */
export function parseCjPrice(value: string | number | undefined): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (!value) return null;
  const parts = String(value)
    .split(/[-–—]{1,2}/)
    .map((p) => toNumber(p))
    .filter((n): n is number => n !== null);
  if (parts.length === 0) return null;
  return Math.min(...parts);
}

export function convertToQar(amount: number, fxRate: number): number {
  return money(amount * fxRate);
}

/** Total stock across CJ warehouses, or null when CJ does not say. */
export function variantStock(variant: CjVariant | undefined): number | null {
  if (!variant?.inventories?.length) return null;
  const total = variant.inventories.reduce(
    (sum, inv) => sum + (inv.totalInventory ?? inv.cjInventory ?? 0),
    0,
  );
  return Number.isFinite(total) ? total : null;
}

/**
 * Unknown stock is NOT in stock.
 *
 * It used to default to in_stock, which quietly turned "CJ did not say"
 * into a promise to the customer. A product nobody can confirm is listed
 * as out of stock: visible, not orderable, and flagged for the operator to
 * check. Wrong in the direction that costs a sale rather than a refund and
 * a bad review.
 */
function stockStatus(count: number | null): string {
  if (count === null) return "out_of_stock";
  if (count <= 0) return "out_of_stock";
  if (count < 10) return "low_stock";
  return "in_stock";
}

/**
 * Cleans a supplier title enough to be legible, without pretending it is
 * good copy. The operator is told to rewrite it; this only removes the
 * worst of the keyword stuffing so the row is readable in the preview.
 */
export function tidyTitle(raw: string): string {
  return raw
    .replace(/\b(hot sale|free shipping|dropshipping|wholesale|new arrival|2024|2025|2026)\b/gi, "")
    .replace(/[|｜/]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,–-]+|[\s,–-]+$/g, "")
    .slice(0, 90)
    .trim();
}

export interface CjMapResult {
  row: RawRow;
  /** Things the operator should know before this goes live. */
  notes: string[];
}

export function cjProductToRow(
  detail: CjProductDetail,
  options: CjMapOptions,
): CjMapResult {
  const notes: string[] = [];

  const variants = detail.variants ?? [];
  const variant =
    (options.variantVid && variants.find((v) => v.vid === options.variantVid)) ||
    variants[0];

  if (variants.length > 1 && !options.variantVid) {
    notes.push(
      `This product has ${variants.length} variants at CJ. Only "${variant?.variantNameEn ?? "the first"}" is being listed; the catalogue has no variant picker.`,
    );
  }

  const rawPrice =
    parseCjPrice(variant?.variantSellPrice) ?? parseCjPrice(detail.sellPrice);

  if (rawPrice === null) {
    notes.push("CJ returned no price for this product, so there is nothing to base yours on.");
  }

  // Landed cost, not item cost. CJ's shipping is frequently larger than
  // the product: pricing from the item alone is how a shop discovers at
  // the end of the month that it sold fifty things for nothing.
  const itemQar = rawPrice === null ? null : convertToQar(rawPrice, options.fxRate);
  const freightQar = options.freightQar ?? null;
  const costQar = itemQar === null ? null : money(itemQar + (freightQar ?? 0));
  const price = costQar === null ? null : money(costQar * options.markup);

  if (itemQar !== null) {
    if (freightQar !== null) {
      notes.push(
        `Landed cost ${costQar} QAR = ${itemQar} item + ${money(freightQar)} shipping (${options.freightMethod ?? "CJ"}, one unit to Qatar). The suggested price is ${options.markup}x that, not ${options.markup}x the item alone.`,
      );
    } else {
      notes.push(
        "CJ would not quote shipping to Qatar for this product, so the cost below is the ITEM ONLY. CJ's shipping often costs more than the product — check it in My CJ before you price this.",
      );
    }
  }

  if (options.fxRate !== 1) {
    notes.push(
      `Prices converted at ${options.fxRate} QAR per unit of CJ's currency. That rate is one you set, not a live exchange rate — check it before a big import.`,
    );
  }

  const stock = variantStock(variant) ?? options.knownStock ?? null;
  if (stock === null) {
    notes.push(
      "CJ would not give a stock figure for this product, so it is listed as OUT OF STOCK. That is deliberate: an unconfirmed product should not be orderable. Check with the supplier, then change it in the product editor.",
    );
  } else if (stock <= 0) {
    notes.push("CJ reports no stock. Listed as out of stock.");
  } else if (stock < 10) {
    notes.push(
      `CJ reports only ${stock} in stock, so this is listed as low stock. A dropshipped product can sell out between your order and theirs.`,
    );
  }

  const images = (detail.productImageSet ?? [])
    .concat(detail.bigImage ? [detail.bigImage] : [])
    .filter((v, i, a) => Boolean(v) && a.indexOf(v) === i)
    .slice(0, 6);

  if (images.length > 0) {
    notes.push(
      "Images point at CJ's servers. Download them and re-host under /products/ before launch: supplier URLs rotate, and next.config.ts does not allow that host.",
    );
  }

  const title = tidyTitle(detail.productNameEn ?? "");

  const row: RawRow = {
    name: title,
    category: options.category,
    brand: options.fallbackBrand,
    price: price === null ? "" : String(price),
    // No compare_at_price, ever. See the note at the top of this file.
    short_description: "",
    description: "",
    features: "",
    specs: "",
    // CJ states no vehicle compatibility, so neither do we.
    fitment_kind: "unspecified",
    fitment_note: "",
    fitment_vehicles: "",
    images: images.join(" | "),
    video: "",
    stock: stockStatus(stock),
    supplier_name: "CJdropshipping",
    supplier_sku: variant?.variantSku ?? detail.productSku ?? "",
    supplier_url: detail.pid
      ? `https://cjdropshipping.com/product/-p-${detail.pid}.html`
      : "",
    supplier_cost_qar: costQar === null ? "" : String(costQar),
    supplier_lead_time_days: "",
  };

  notes.push(
    "Title, description, features and specs are yours to write. A supplier title and a pasted description are the two things that most mark a store as a reseller.",
  );

  return { row, notes };
}
