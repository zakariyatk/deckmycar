import "server-only";

import { readFileSync, statSync } from "node:fs";
import { PRODUCTS } from "@/data/products";
import { storeLocation } from "./db/store-path";
import type { Product } from "./types";
import type { ProductOverride } from "./db/local-store";

/* =========================================================================
   Runtime catalogue
   -------------------------------------------------------------------------
   The live catalogue is three things layered together:

   1. `src/data/products.ts`   — the seeded sample products.
   2. `importedProducts`       — real products added through the admin
                                 importer, stored as full records.
   3. `productOverrides`       — per-product edits made in the admin, applied
                                 over whichever of the two a product came from.

   Sample products can be switched off (`showSampleProducts`), which is what
   happens when a real catalogue is imported. They are hidden rather than
   deleted, so the switch is reversible and nothing is lost.

   The read is synchronous on purpose: every catalogue accessor is sync and
   called from dozens of server components, and the backing store is a small
   local JSON file. It is re-read only when the file's mtime changes, which
   also means an edit saved in one Next.js bundle is picked up by the others.
   When Supabase replaces the local store this module goes away: imported
   products become rows and overrides become columns.

   Server-only: these records carry supplier name, SKU, URL and landed cost.
   ========================================================================= */

const FILE = storeLocation().file;

interface RuntimeCatalogue {
  overrides: Record<string, ProductOverride>;
  imported: Product[];
  showSamples: boolean;
}

const EMPTY: RuntimeCatalogue = { overrides: {}, imported: [], showSamples: true };

let cachedMtimeMs: number | null = null;
let cached: RuntimeCatalogue = EMPTY;

function runtime(): RuntimeCatalogue {
  let mtime = -1;
  try {
    mtime = statSync(FILE).mtimeMs;
  } catch {
    // No store file yet: the seeded catalogue stands on its own.
    cachedMtimeMs = -1;
    cached = EMPTY;
    return cached;
  }

  if (cachedMtimeMs === mtime) return cached;

  try {
    const parsed = JSON.parse(readFileSync(FILE, "utf8")) as {
      productOverrides?: Record<string, ProductOverride>;
      importedProducts?: Product[];
      settings?: { showSampleProducts?: boolean };
    };
    cached = {
      overrides: parsed.productOverrides ?? {},
      imported: Array.isArray(parsed.importedProducts) ? parsed.importedProducts : [],
      showSamples: parsed.settings?.showSampleProducts !== false,
    };
    cachedMtimeMs = mtime;
  } catch {
    // Mid-write or corrupt. Keep the last good copy and retry next read.
  }
  return cached;
}

export function overrideMap(): Record<string, ProductOverride> {
  return runtime().overrides;
}

/** Forces the next read to hit disk. Called after the admin saves a change. */
export function invalidateOverrides(): void {
  cachedMtimeMs = null;
}

export function applyOverride(product: Product): Product {
  const patch = overrideMap()[product.id];
  if (!patch) return product;
  // Only the keys the admin actually set are applied; `undefined` entries
  // must not blank out a stored value.
  const merged: Product = { ...product };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) {
      (merged as unknown as Record<string, unknown>)[key] = value;
    }
  }
  return merged;
}

export function applyOverrides(products: Product[]): Product[] {
  const map = overrideMap();
  if (Object.keys(map).length === 0) return products;
  return products.map(applyOverride);
}

/** True when the seeded sample products are part of the live catalogue. */
export function sampleProductsVisible(): boolean {
  return runtime().showSamples;
}

/** Products added through the importer, before overrides are applied. */
export function importedProductsSync(): Product[] {
  return runtime().imported;
}

/**
 * The live catalogue: imported products first (they are the real ones), then
 * the samples when they are switched on, with admin edits applied to both.
 */
export function catalogueSource(): Product[] {
  const { imported, showSamples } = runtime();
  const seeded = showSamples ? PRODUCTS : [];
  // An imported product wins over a seeded one with the same id, so a
  // sample can be superseded rather than duplicated.
  const importedIds = new Set(imported.map((p) => p.id));
  const importedSlugs = new Set(imported.map((p) => p.slug));
  const rest = seeded.filter(
    (p) => !importedIds.has(p.id) && !importedSlugs.has(p.slug),
  );
  return applyOverrides([...imported, ...rest]);
}

let indexMtime: number | null = null;
let byId = new Map<string, Product>();
let bySlug = new Map<string, Product>();

function indexes(): { byId: Map<string, Product>; bySlug: Map<string, Product> } {
  // Rebuilt only when the store file changes; the seed itself is static.
  const current = cachedMtimeMs;
  if (indexMtime !== current || byId.size === 0) {
    const list = catalogueSource();
    byId = new Map(list.map((p) => [p.id, p]));
    bySlug = new Map(list.map((p) => [p.slug, p]));
    indexMtime = cachedMtimeMs;
  }
  return { byId, bySlug };
}

/**
 * The record as it was seeded or imported, before admin overrides. The
 * product editor shows this as "what a reset would restore".
 */
export function baseProductById(id: string): Product | undefined {
  const { imported, showSamples } = runtime();
  return (
    imported.find((p) => p.id === id) ??
    (showSamples ? PRODUCTS.find((p) => p.id === id) : undefined)
  );
}

/** Every slug in the live catalogue, for generateStaticParams. */
export function catalogueSlugs(): string[] {
  return catalogueSource().map((p) => p.slug);
}

export function catalogueById(id: string): Product | undefined {
  runtime();
  return indexes().byId.get(id);
}

export function catalogueBySlug(slug: string): Product | undefined {
  runtime();
  return indexes().bySlug.get(slug);
}
