import { promises as fs } from "node:fs";
import type {
  Customer,
  DiscountCode,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  Product,
  PromoBanner,
  StockStatus,
  StoreSettings,
  SupplierReview,
} from "../types";
import { DEFAULT_SETTINGS } from "../settings";
import { storeLocation } from "./store-path";

/* =========================================================================
   Local JSON store — DEVELOPMENT ONLY
   -------------------------------------------------------------------------
   This exists so the whole storefront, checkout and admin can be built and
   tested before Supabase credentials exist. It writes to ./data/runtime,
   which is gitignored.

   It is NOT suitable for production: two simultaneous writers can still lose
   each other's changes, there is no backup, and there is no access control
   beyond the filesystem. `src/lib/db/index.ts` switches to Supabase once the
   env vars are set.

   The in-memory copy is revalidated against the file's mtime on every read.
   That matters because Next.js bundles route handlers, server actions and
   server components separately, so this module can be instantiated more than
   once in a single process — a plain module-level cache would let the admin
   save an order that the storefront API then could not see.
   ========================================================================= */


interface Shape {
  orders: Order[];
  customers: Customer[];
  discounts: DiscountCode[];
  subscribers: NewsletterSubscriber[];
  banners: PromoBanner[];
  settings: StoreSettings;
  /** Admin merchandising overrides keyed by product id. */
  productOverrides: Record<string, ProductOverride>;
  /**
   * Products added through the admin importer. Full records, including
   * supplier data, stored alongside the seeded catalogue rather than
   * replacing it, so the sample products can be switched off and back on.
   */
  importedProducts: Product[];
  /**
   * CJdropshipping tokens. Server-side only: they are credentials, and the
   * store file is never served. Kept here rather than in memory because
   * they last 180 days and CJ rate-limits issuing them to one per second.
   */
  cjAuth: CjStoredAuth | null;
}

export interface CjStoredAuth {
  accessToken: string;
  accessTokenExpiryDate: string;
  refreshToken: string;
  refreshTokenExpiryDate: string;
}

/**
 * Fields the admin can change on a seeded product without editing source.
 * Applied over the catalogue record on read.
 */
export interface ProductOverride {
  price?: number;
  compareAtPrice?: number | null;
  stock?: StockStatus;
  featured?: boolean;
  bestSeller?: boolean;
  name?: string;
  shortDescription?: string;
  description?: string;
  images?: string[];
  video?: string | null;
}

const EMPTY: Shape = {
  orders: [],
  customers: [],
  discounts: [],
  subscribers: [],
  banners: [],
  settings: DEFAULT_SETTINGS,
  productOverrides: {},
  importedProducts: [],
  cjAuth: null,
};

const { root: ROOT, file: FILE } = storeLocation();

let cache: Shape | null = null;
/** mtime of the file the cache was built from; -1 when there was no file. */
let cacheMtimeMs = -1;
let writeQueue: Promise<void> = Promise.resolve();

async function currentMtime(): Promise<number> {
  try {
    return (await fs.stat(FILE)).mtimeMs;
  } catch {
    return -1;
  }
}

async function load(): Promise<Shape> {
  const mtime = await currentMtime();
  if (cache && mtime === cacheMtimeMs) return cache;

  if (mtime === -1) {
    cache = structuredClone(EMPTY);
    cacheMtimeMs = -1;
    return cache;
  }

  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<Shape>;
    cache = {
      ...EMPTY,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
    cacheMtimeMs = mtime;
  } catch {
    // Mid-write or corrupt. Keep whatever we had rather than wiping it, and
    // leave cacheMtimeMs alone so the next read tries again.
    cache ??= structuredClone(EMPTY);
  }
  return cache;
}

/** How many previous versions of the store to keep beside it. */
const BACKUP_COPIES = 10;

/**
 * Keeps a handful of previous versions of the store file.
 *
 * Everything the shop knows — orders, customers, imported products — is in
 * one JSON file with no database behind it. A bad import, a mistaken
 * delete, or a half-written file leaves nothing to go back to. These
 * copies are not a backup strategy; they are the difference between losing
 * an afternoon and losing the lot, and they cost one file copy per write.
 *
 * Supabase remains the real answer, and docs/SETUP.md §5.2 still says so.
 */
async function rotateBackups(): Promise<void> {
  try {
    const stat = await fs.stat(FILE).catch(() => null);
    if (!stat) return;

    // Shift older copies along: .9 is dropped, .1 becomes .2, and so on.
    for (let i = BACKUP_COPIES - 1; i >= 1; i--) {
      const from = `${FILE}.${i}.bak`;
      const to = `${FILE}.${i + 1}.bak`;
      await fs.rename(from, to).catch(() => {});
    }
    await fs.copyFile(FILE, `${FILE}.1.bak`).catch(() => {});
  } catch {
    // A failed backup must never stop an order being written. The write
    // itself is what matters; the copy is a courtesy.
  }
}

async function persist(): Promise<void> {
  const data = cache;
  if (!data) return;
  // Serialise writes so two concurrent requests in this instance can't
  // interleave, and write through a temp file so a reader never sees a
  // half-written document.
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(ROOT, { recursive: true });
    await rotateBackups();
    const tmp = `${FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmp, FILE);
    cacheMtimeMs = await currentMtime();
  });
  return writeQueue;
}

/* --- Settings ------------------------------------------------------------ */

export async function readSettings(): Promise<StoreSettings> {
  const db = await load();
  return db.settings;
}

export async function writeSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
  const db = await load();
  db.settings = { ...db.settings, ...patch };
  await persist();
  return db.settings;
}

/* --- Orders -------------------------------------------------------------- */

export async function listOrders(): Promise<Order[]> {
  const db = await load();
  return db.orders.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function findOrderByReference(reference: string): Promise<Order | undefined> {
  const db = await load();
  return db.orders.find((o) => o.reference.toLowerCase() === reference.toLowerCase());
}

export async function findOrderById(id: string): Promise<Order | undefined> {
  const db = await load();
  return db.orders.find((o) => o.id === id);
}

export async function insertOrder(order: Order): Promise<Order> {
  const db = await load();
  db.orders.push(order);
  await persist();
  return order;
}

export async function updateOrder(
  id: string,
  patch: Partial<Order>,
): Promise<Order | undefined> {
  const db = await load();
  const i = db.orders.findIndex((o) => o.id === id);
  if (i === -1) return undefined;
  db.orders[i] = { ...db.orders[i], ...patch, updatedAt: new Date().toISOString() };
  await persist();
  return db.orders[i];
}

export async function appendOrderTimeline(
  id: string,
  status: OrderStatus,
  note: string | null,
): Promise<Order | undefined> {
  const db = await load();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return undefined;
  order.status = status;
  order.updatedAt = new Date().toISOString();
  order.timeline.push({ at: order.updatedAt, status, note });
  await persist();
  return order;
}

/* --- Customers ----------------------------------------------------------- */

export async function listCustomers(): Promise<Customer[]> {
  const db = await load();
  return db.customers.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function upsertCustomer(customer: Customer): Promise<Customer> {
  const db = await load();
  const i = db.customers.findIndex(
    (c) => c.email.toLowerCase() === customer.email.toLowerCase(),
  );
  if (i === -1) {
    db.customers.push(customer);
  } else {
    db.customers[i] = { ...db.customers[i], ...customer, id: db.customers[i].id };
  }
  await persist();
  return db.customers[i === -1 ? db.customers.length - 1 : i];
}

/* --- Discounts ----------------------------------------------------------- */

export async function listDiscounts(): Promise<DiscountCode[]> {
  const db = await load();
  return db.discounts;
}

export async function findDiscount(code: string): Promise<DiscountCode | undefined> {
  const db = await load();
  return db.discounts.find((d) => d.code.toLowerCase() === code.trim().toLowerCase());
}

export async function saveDiscount(discount: DiscountCode): Promise<DiscountCode> {
  const db = await load();
  const i = db.discounts.findIndex(
    (d) => d.code.toLowerCase() === discount.code.toLowerCase(),
  );
  if (i === -1) db.discounts.push(discount);
  else db.discounts[i] = discount;
  await persist();
  return discount;
}

/**
 * Records one use of a code, so a usage limit actually bites and the admin's
 * "used" column is real. Called once per placed order, after the order row
 * is written.
 */
export async function recordDiscountUse(code: string): Promise<void> {
  const db = await load();
  const discount = db.discounts.find(
    (d) => d.code.toLowerCase() === code.trim().toLowerCase(),
  );
  if (!discount) return;
  discount.timesUsed += 1;
  await persist();
}

export async function deleteDiscount(code: string): Promise<void> {
  const db = await load();
  db.discounts = db.discounts.filter(
    (d) => d.code.toLowerCase() !== code.toLowerCase(),
  );
  await persist();
}

/* --- Imported products --------------------------------------------------- */

export async function listImportedProducts(): Promise<Product[]> {
  const db = await load();
  return db.importedProducts;
}

export interface ImportOutcome {
  created: number;
  updated: number;
  total: number;
}

/**
 * Writes imported products.
 *
 * - "merge" adds new products and replaces existing ones with the same id,
 *   leaving everything else alone.
 * - "replace" makes these the entire imported catalogue, so a bad import can
 *   be undone by importing the corrected file.
 *
 * Seeded sample products are never touched by either mode.
 */
export async function saveImportedProducts(
  products: Product[],
  mode: "merge" | "replace",
): Promise<ImportOutcome> {
  const db = await load();
  const before = new Set(db.importedProducts.map((p) => p.id));

  if (mode === "replace") {
    db.importedProducts = products.slice();
  } else {
    const byId = new Map(db.importedProducts.map((p) => [p.id, p]));
    for (const product of products) byId.set(product.id, product);
    db.importedProducts = [...byId.values()];
  }

  await persist();

  let created = 0;
  let updated = 0;
  for (const product of products) {
    if (before.has(product.id)) updated += 1;
    else created += 1;
  }
  return { created, updated, total: db.importedProducts.length };
}

/** Removes one imported product. Seeded products cannot be deleted here. */
/** Replace a product's cached supplier reviews. See the Postgres adapter. */
export async function setSupplierReviews(
  id: string,
  reviews: SupplierReview[],
): Promise<boolean> {
  const db = await load();
  const product = db.importedProducts.find((p) => p.id === id);
  if (!product) return false;
  product.supplierReviews = reviews;
  await persist();
  return true;
}

export async function deleteImportedProduct(id: string): Promise<boolean> {
  const db = await load();
  const before = db.importedProducts.length;
  db.importedProducts = db.importedProducts.filter((p) => p.id !== id);
  if (db.importedProducts.length === before) return false;
  // An override left behind would re-apply to a future product with the
  // same id, so clear it at the same time.
  delete db.productOverrides[id];
  await persist();
  return true;
}

/* --- Supplier credentials ------------------------------------------------ */

export async function readCjAuth(): Promise<CjStoredAuth | null> {
  const db = await load();
  return db.cjAuth;
}

export async function writeCjAuth(auth: CjStoredAuth): Promise<void> {
  const db = await load();
  db.cjAuth = {
    accessToken: auth.accessToken,
    accessTokenExpiryDate: auth.accessTokenExpiryDate,
    refreshToken: auth.refreshToken,
    refreshTokenExpiryDate: auth.refreshTokenExpiryDate,
  };
  await persist();
}

/** Forgets the stored tokens, e.g. after changing the API key. */
export async function clearCjAuth(): Promise<void> {
  const db = await load();
  db.cjAuth = null;
  await persist();
}

/* --- Newsletter ---------------------------------------------------------- */

export async function listSubscribers(): Promise<NewsletterSubscriber[]> {
  const db = await load();
  return db.subscribers;
}

export async function addSubscriber(sub: NewsletterSubscriber): Promise<boolean> {
  const db = await load();
  const exists = db.subscribers.some(
    (s) => s.email.toLowerCase() === sub.email.toLowerCase(),
  );
  if (exists) return false;
  db.subscribers.push(sub);
  await persist();
  return true;
}

export async function removeSubscriber(email: string): Promise<void> {
  const db = await load();
  db.subscribers = db.subscribers.filter(
    (s) => s.email.toLowerCase() !== email.toLowerCase(),
  );
  await persist();
}

/* --- Banners ------------------------------------------------------------- */

export async function listBanners(): Promise<PromoBanner[]> {
  const db = await load();
  return db.banners;
}

export async function saveBanner(banner: PromoBanner): Promise<PromoBanner> {
  const db = await load();
  const i = db.banners.findIndex((b) => b.id === banner.id);
  if (i === -1) db.banners.push(banner);
  else db.banners[i] = banner;
  await persist();
  return banner;
}

/* --- Product overrides --------------------------------------------------- */

export async function listProductOverrides(): Promise<Record<string, ProductOverride>> {
  const db = await load();
  return db.productOverrides;
}

export async function saveProductOverride(
  productId: string,
  patch: ProductOverride,
): Promise<ProductOverride> {
  const db = await load();
  db.productOverrides[productId] = { ...db.productOverrides[productId], ...patch };
  await persist();
  return db.productOverrides[productId];
}

export async function clearProductOverride(productId: string): Promise<void> {
  const db = await load();
  delete db.productOverrides[productId];
  await persist();
}
