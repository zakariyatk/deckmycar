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

   The accessors are async because one of the two backing stores is a
   database. On the JSON store the read is still synchronous underneath,
   re-read only when the file's mtime changes, so an edit saved in one
   Next.js bundle is picked up by the others. On Supabase the products are
   fetched and held for a few seconds, so a page that asks for the
   catalogue five times makes one query rather than five.

   On Supabase there are no overrides: a product is a row, and the admin
   edits it. The seeded samples still live in code, so they are read-only
   there — they are demonstration data meant to be switched off.

   Server-only: these records carry supplier name, SKU, URL and landed cost.
   ========================================================================= */

import { isSupabaseConfigured, listImportedProducts, readSettings } from "./db";

const FILE = storeLocation().file;

/**
 * How long a Supabase read is reused. Long enough that one page render
 * makes one query; short enough that an admin edit shows up on the next
 * look without anyone clearing anything. invalidate() shortcuts it after
 * a write.
 */
const DB_CACHE_MS = 5_000;

interface RuntimeCatalogue {
  overrides: Record<string, ProductOverride>;
  imported: Product[];
  showSamples: boolean;
}

const EMPTY: RuntimeCatalogue = { overrides: {}, imported: [], showSamples: true };

let cachedMtimeMs: number | null = null;
let cached: RuntimeCatalogue = EMPTY;
let dbCachedAt = 0;

async function runtime(): Promise<RuntimeCatalogue> {
  if (isSupabaseConfigured()) {
    if (Date.now() - dbCachedAt < DB_CACHE_MS && cached !== EMPTY) return cached;
    const [imported, settings] = await Promise.all([
      listImportedProducts(),
      readSettings(),
    ]);
    cached = {
      // A product in the database is already whole: nothing to layer.
      overrides: {},
      imported,
      showSamples: settings.showSampleProducts !== false,
    };
    dbCachedAt = Date.now();
    return cached;
  }
  return runtimeFromFile();
}

function runtimeFromFile(): RuntimeCatalogue {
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

export async function overrideMap(): Promise<Record<string, ProductOverride>> {
  return (await runtime()).overrides;
}

/** Forces the next read to go to the store. Called after the admin saves. */
export function invalidateOverrides(): void {
  cachedMtimeMs = null;
  dbCachedAt = 0;
}

export function applyOverride(
  product: Product,
  map: Record<string, ProductOverride>,
): Product {
  const patch = map[product.id];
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

export function applyOverrides(
  products: Product[],
  map: Record<string, ProductOverride>,
): Product[] {
  if (Object.keys(map).length === 0) return products;
  return products.map((p) => applyOverride(p, map));
}

/** True when the seeded sample products are part of the live catalogue. */
export async function sampleProductsVisible(): Promise<boolean> {
  return (await runtime()).showSamples;
}

/** Products added through the importer, before overrides are applied. */
export async function importedProductsSync(): Promise<Product[]> {
  return (await runtime()).imported;
}

/**
 * The live catalogue: imported products first (they are the real ones), then
 * the samples when they are switched on, with admin edits applied to both.
 */
export async function catalogueSource(): Promise<Product[]> {
  const { imported, showSamples, overrides } = await runtime();
  const seeded = showSamples ? PRODUCTS : [];
  // An imported product wins over a seeded one with the same id, so a
  // sample can be superseded rather than duplicated.
  const importedIds = new Set(imported.map((p) => p.id));
  const importedSlugs = new Set(imported.map((p) => p.slug));
  const rest = seeded.filter(
    (p) => !importedIds.has(p.id) && !importedSlugs.has(p.slug),
  );
  return applyOverrides([...imported, ...rest], overrides);
}

let indexStamp: string | null = null;
let byId = new Map<string, Product>();
let bySlug = new Map<string, Product>();

async function indexes(): Promise<{
  byId: Map<string, Product>;
  bySlug: Map<string, Product>;
}> {
  // Rebuilt when the backing store changes: the file's mtime, or the
  // moment the database copy was taken. The seed itself is static.
  const stamp = `${cachedMtimeMs}:${dbCachedAt}`;
  if (indexStamp !== stamp || byId.size === 0) {
    const list = await catalogueSource();
    byId = new Map(list.map((p) => [p.id, p]));
    bySlug = new Map(list.map((p) => [p.slug, p]));
    indexStamp = stamp;
  }
  return { byId, bySlug };
}

/**
 * The record as it was seeded or imported, before admin overrides. The
 * product editor shows this as "what a reset would restore".
 */
export async function baseProductById(id: string): Promise<Product | undefined> {
  const { imported, showSamples } = await runtime();
  return (
    imported.find((p) => p.id === id) ??
    (showSamples ? PRODUCTS.find((p) => p.id === id) : undefined)
  );
}

/** Every slug in the live catalogue, for generateStaticParams. */
export async function catalogueSlugs(): Promise<string[]> {
  return (await catalogueSource()).map((p) => p.slug);
}

export async function catalogueById(id: string): Promise<Product | undefined> {
  return (await indexes()).byId.get(id);
}

export async function catalogueBySlug(slug: string): Promise<Product | undefined> {
  return (await indexes()).bySlug.get(slug);
}
