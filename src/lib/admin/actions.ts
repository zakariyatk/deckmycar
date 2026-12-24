"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "./session";
import { invalidateOverrides } from "../catalog-store";
import { internalProductById, internalProducts } from "../catalog";
import { buildImportPlan, type ExistingCatalogue } from "../import/products";
import { serialisePlan, type ImportFormState } from "../import/plan";
import {
  cjAvailableLogistics,
  cjCreateOrder,
  cjListRows,
  cjFreightQuote,
  cjProductReviews,
  cjReviewDigest,
  cjOrderDetail,
  cjProductDetail,
  cjSandboxMode,
  cjSearchProducts,
  cjVariantStock,
  isCjConfigured,
} from "../suppliers/cj/client";
import { buildCjOrder } from "../suppliers/cj/fulfil";
import { cjSyncable, syncCjProducts } from "../suppliers/cj/sync";
import { cjProductToRow, parseCjPrice, tidyTitle } from "../suppliers/cj/map";
import type { CjPanelState } from "../suppliers/cj/state";
import type { CjReviewDigest } from "../suppliers/cj/types";
import { CATEGORIES } from "@/data/categories";
import {
  appendOrderTimeline,
  clearProductOverride,
  deleteDiscount,
  deleteImportedProduct,
  setSupplierReviews,
  findOrderById,
  listDiscounts,
  listImportedProducts,
  removeSubscriber,
  saveBanner,
  readSettings,
  saveDiscount,
  saveImportedProducts,
  saveProductOverride,
  updateOrder,
  writeSettings,
} from "../db";
import type {
  CategorySlug,
  DiscountCode,
  DiscountKind,
  FulfilmentStatus,
  OrderStatus,
  PaymentStatus,
  PromoBanner,
  StockStatus,
  StoreSettings,
} from "../types";
import { normaliseQatarMobile } from "../format";

/* =========================================================================
   Admin server actions
   -------------------------------------------------------------------------
   Every action re-checks the session before touching the store, and every
   one validates its own input rather than trusting the form. They redirect
   back with ?ok= or ?err= so a result survives the navigation without any
   client-side state.
   ========================================================================= */

const ORDER_STATUSES: OrderStatus[] = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

const FULFILMENT_STATUSES: FulfilmentStatus[] = [
  "not_ordered",
  "ordered_from_supplier",
  "supplier_shipped",
  "received",
  "dispatched",
];

const PAYMENT_STATUSES: PaymentStatus[] = ["pending", "paid", "failed", "refunded"];

const STOCK_STATUSES: StockStatus[] = [
  "in_stock",
  "low_stock",
  "out_of_stock",
  "preorder",
];

function str(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function bool(form: FormData, key: string): boolean {
  return form.get(key) === "on" || form.get(key) === "true";
}

/** Parses a money field. Returns null for blank, undefined for invalid. */
function money(form: FormData, key: string): number | null | undefined {
  const raw = str(form, key);
  if (raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 100) / 100;
}

function back(path: string, ok?: string, err?: string): never {
  const qs = ok
    ? `?ok=${encodeURIComponent(ok)}`
    : err
      ? `?err=${encodeURIComponent(err)}`
      : "";
  redirect(`${path}${qs}`);
}

/* --- Orders -------------------------------------------------------------- */

export async function updateOrderAction(formData: FormData) {
  await requireAdmin();

  const id = str(formData, "id");
  const to = `/admin/orders/${id}`;

  const status = str(formData, "status") as OrderStatus;
  const fulfilment = str(formData, "fulfilment") as FulfilmentStatus;
  const paymentStatus = str(formData, "paymentStatus") as PaymentStatus;
  const trackingRef = str(formData, "trackingRef");
  const notes = str(formData, "notes");
  const timelineNote = str(formData, "timelineNote");

  if (!ORDER_STATUSES.includes(status)) back(to, undefined, "Unknown order status.");
  if (!FULFILMENT_STATUSES.includes(fulfilment)) {
    back(to, undefined, "Unknown fulfilment status.");
  }
  if (!PAYMENT_STATUSES.includes(paymentStatus)) {
    back(to, undefined, "Unknown payment status.");
  }

  const existing = await updateOrder(id, {
    fulfilment,
    paymentStatus,
    trackingRef: trackingRef || null,
    notes: notes || null,
  });
  if (!existing) back("/admin/orders", undefined, "That order no longer exists.");

  // The timeline is append-only, so a status change is recorded as an event
  // rather than overwriting the history.
  if (existing.status !== status || timelineNote) {
    await appendOrderTimeline(id, status, timelineNote || null);
  }

  revalidatePath("/admin/orders");
  revalidatePath(to);
  back(to, "Order updated.");
}

/* --- Products ------------------------------------------------------------ */

export async function saveProductAction(formData: FormData) {
  await requireAdmin();

  const id = str(formData, "id");
  const to = `/admin/products/${id}`;

  const product = await internalProductById(id);
  if (!product) back("/admin/products", undefined, "That product no longer exists.");

  const price = money(formData, "price");
  if (price === undefined || price === null || price <= 0) {
    back(to, undefined, "Enter a selling price greater than zero.");
  }

  const compareAtPrice = money(formData, "compareAtPrice");
  if (compareAtPrice === undefined) {
    back(to, undefined, "The was-price must be a number, or blank.");
  }
  // A "was" price below the selling price would show a negative discount and
  // is almost always a typo; one equal to it shows a 0% badge. Reject both.
  if (compareAtPrice !== null && compareAtPrice <= price) {
    back(
      to,
      undefined,
      "The was-price must be higher than the selling price, or blank. Only set it if the product genuinely sold at that price.",
    );
  }

  const stock = str(formData, "stock") as StockStatus;
  if (!STOCK_STATUSES.includes(stock)) back(to, undefined, "Unknown stock status.");

  const name = str(formData, "name");
  if (!name) back(to, undefined, "The product needs a name.");

  // Media paths. Same rules the importer applies, so a value saved here
  // cannot be one the importer would have rejected.
  const images = str(formData, "images")
    .split(/\s*\|\s*|\s*\n\s*/)
    .map((v) => v.trim())
    .filter(Boolean);
  for (const image of images) {
    if (image.startsWith("/")) continue;
    try {
      if (new URL(image).protocol !== "https:") throw new Error("scheme");
    } catch {
      back(to, undefined, `"${image}" is not an https URL or a /products/... path.`);
    }
  }

  const videoRaw = str(formData, "video");
  let video: string | null = null;
  if (videoRaw) {
    if (/youtube\.com|youtu\.be|vimeo\.com|tiktok\.com/i.test(videoRaw)) {
      back(
        to,
        undefined,
        "That is a video page, not a video file. Host the .mp4 yourself and give its path.",
      );
    }
    if (!/\.(mp4|webm)(\?|$)/i.test(videoRaw)) {
      back(to, undefined, "The video must be a .mp4 or .webm file.");
    }
    if (!videoRaw.startsWith("/")) {
      try {
        if (new URL(videoRaw).protocol !== "https:") throw new Error("scheme");
      } catch {
        back(to, undefined, "The video must be an https URL or a /products/... path.");
      }
    }
    video = videoRaw;
  }

  await saveProductOverride(id, {
    name,
    price,
    compareAtPrice,
    stock,
    shortDescription: str(formData, "shortDescription") || undefined,
    description: str(formData, "description") || undefined,
    featured: bool(formData, "featured"),
    bestSeller: bool(formData, "bestSeller"),
    images,
    video,
  });
  invalidateOverrides();

  revalidatePath("/", "layout");
  back(to, "Product saved. The storefront is updated.");
}

export async function resetProductAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  await clearProductOverride(id);
  invalidateOverrides();
  revalidatePath("/", "layout");
  back(`/admin/products/${id}`, "Reverted to the seeded values.");
}

export async function toggleProductFlagAction(formData: FormData) {
  await requireAdmin();

  const id = str(formData, "id");
  const flag = str(formData, "flag");
  if (flag !== "featured" && flag !== "bestSeller") {
    back("/admin/products", undefined, "Unknown flag.");
  }

  const product = await internalProductById(id);
  if (!product) back("/admin/products", undefined, "That product no longer exists.");

  await saveProductOverride(id, { [flag]: !product[flag] });
  invalidateOverrides();
  revalidatePath("/", "layout");
  back("/admin/products", "Updated.");
}

/* --- Discounts ----------------------------------------------------------- */

export async function saveDiscountAction(formData: FormData) {
  await requireAdmin();
  const to = "/admin/marketing";

  const code = str(formData, "code").toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9-]{3,24}$/.test(code)) {
    back(to, undefined, "Codes are 3–24 characters: letters, numbers and hyphens.");
  }

  const kind = str(formData, "kind") as DiscountKind;
  if (!["percent", "fixed", "free_delivery"].includes(kind)) {
    back(to, undefined, "Unknown discount type.");
  }

  const value = Number(str(formData, "value") || "0");
  if (!Number.isFinite(value) || value < 0) {
    back(to, undefined, "The value must be a positive number.");
  }
  if (kind === "percent" && (value <= 0 || value > 90)) {
    back(to, undefined, "A percentage discount must be between 1 and 90.");
  }
  if (kind === "fixed" && value <= 0) {
    back(to, undefined, "A fixed discount must be greater than zero.");
  }

  const minSubtotal = Number(str(formData, "minSubtotal") || "0");
  if (!Number.isFinite(minSubtotal) || minSubtotal < 0) {
    back(to, undefined, "The minimum spend must be zero or more.");
  }

  const expiresRaw = str(formData, "expiresAt");
  let expiresAt: string | null = null;
  if (expiresRaw) {
    const parsed = Date.parse(`${expiresRaw}T23:59:59Z`);
    if (!Number.isFinite(parsed)) back(to, undefined, "That expiry date is not valid.");
    expiresAt = new Date(parsed).toISOString();
  }

  const limitRaw = str(formData, "usageLimit");
  let usageLimit: number | null = null;
  if (limitRaw) {
    const n = Number(limitRaw);
    if (!Number.isFinite(n) || n < 1) {
      back(to, undefined, "The usage limit must be 1 or more, or blank for unlimited.");
    }
    usageLimit = Math.floor(n);
  }

  // Keep the existing redemption count when editing, so a code can't have
  // its usage limit reset by accident.
  const existing = (await listDiscounts()).find(
    (d) => d.code.toLowerCase() === code.toLowerCase(),
  );

  const discount: DiscountCode = {
    code,
    kind,
    value: kind === "free_delivery" ? 0 : value,
    minSubtotal,
    expiresAt,
    usageLimit,
    timesUsed: existing?.timesUsed ?? 0,
    active: bool(formData, "active"),
  };

  await saveDiscount(discount);
  revalidatePath(to);
  back(to, `Code ${code} saved.`);
}

export async function deleteDiscountAction(formData: FormData) {
  await requireAdmin();
  const code = str(formData, "code");
  await deleteDiscount(code);
  revalidatePath("/admin/marketing");
  back("/admin/marketing", `Code ${code} deleted.`);
}

/* --- Banners ------------------------------------------------------------- */

export async function saveBannerAction(formData: FormData) {
  await requireAdmin();
  const to = "/admin/marketing";

  const headline = str(formData, "headline");
  if (!headline) back(to, undefined, "The banner needs a headline.");

  const ctaHref = str(formData, "ctaHref") || "/shop";
  // Internal paths only: an admin banner should not be able to point the
  // storefront's main call to action at another site.
  if (!ctaHref.startsWith("/") || ctaHref.startsWith("//")) {
    back(to, undefined, "The link must be a path on this site, such as /shop.");
  }

  const banner: PromoBanner = {
    id: str(formData, "id") || crypto.randomUUID(),
    headline,
    subhead: str(formData, "subhead"),
    ctaLabel: str(formData, "ctaLabel") || "Shop now",
    ctaHref,
    active: bool(formData, "active"),
  };

  await saveBanner(banner);
  revalidatePath("/", "layout");
  back(to, "Banner saved.");
}

/* --- Newsletter ---------------------------------------------------------- */

export async function removeSubscriberAction(formData: FormData) {
  await requireAdmin();
  const email = str(formData, "email");
  await removeSubscriber(email);
  revalidatePath("/admin/marketing");
  back("/admin/marketing", "Subscriber removed.");
}

/* --- Settings ------------------------------------------------------------ */

export async function saveSettingsAction(formData: FormData) {
  await requireAdmin();
  const to = "/admin/settings";

  const businessName = str(formData, "businessName");
  if (!businessName) back(to, undefined, "The business needs a name.");

  const supportEmail = str(formData, "supportEmail");
  if (supportEmail && !/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(supportEmail)) {
    back(to, undefined, "That support email is not a valid address.");
  }

  // Stored as digits only, international format, so wa.me links work.
  const whatsappRaw = str(formData, "whatsappNumber").replace(/[^\d]/g, "");
  let whatsappNumber = "";
  if (whatsappRaw) {
    const local = normaliseQatarMobile(whatsappRaw.replace(/^974/, ""));
    if (local) {
      whatsappNumber = `974${local}`;
    } else if (whatsappRaw.length >= 8 && whatsappRaw.length <= 15) {
      // Allow a non-Qatari business number rather than silently dropping it.
      whatsappNumber = whatsappRaw;
    } else {
      back(to, undefined, "That WhatsApp number does not look right.");
    }
  }

  const codFee = money(formData, "codFee");
  if (codFee === undefined || codFee === null) {
    back(to, undefined, "The COD fee must be a number (use 0 for none).");
  }

  const thresholdRaw = str(formData, "freeDeliveryThreshold");
  let freeDeliveryThreshold: number | null = null;
  if (thresholdRaw) {
    const n = Number(thresholdRaw);
    if (!Number.isFinite(n) || n <= 0) {
      back(to, undefined, "The free-delivery threshold must be above zero, or blank.");
    }
    freeDeliveryThreshold = Math.round(n * 100) / 100;
  }

  const taxEnabled = bool(formData, "taxEnabled");
  const taxRate = Number(str(formData, "taxRate") || "0");
  if (taxEnabled && (!Number.isFinite(taxRate) || taxRate <= 0 || taxRate > 50)) {
    back(to, undefined, "Enter a tax rate between 0 and 50 percent, or switch tax off.");
  }

  const patch: Partial<StoreSettings> = {
    businessName,
    legalName: str(formData, "legalName") || null,
    supportEmail,
    whatsappNumber,
    instagramHandle: str(formData, "instagramHandle").replace(/^@/, ""),
    tiktokHandle: str(formData, "tiktokHandle").replace(/^@/, ""),
    codEnabled: bool(formData, "codEnabled"),
    codFee,
    freeDeliveryThreshold,
    taxEnabled,
    taxRate: taxEnabled ? taxRate : 0,
    taxLabel: str(formData, "taxLabel") || "VAT",
    demoCatalogue: bool(formData, "demoCatalogue"),
    announcements: str(formData, "announcements")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6),
    announcementsAr: str(formData, "announcementsAr")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6),
  };

  await writeSettings(patch);
  revalidatePath("/", "layout");
  back(to, "Settings saved.");
}

export async function saveDeliveryZonesAction(formData: FormData) {
  await requireAdmin();
  const to = "/admin/settings";

  const ids = formData.getAll("zoneId").map(String);
  const zones = ids.map((id, i) => ({
    id,
    name: String(formData.getAll("zoneName")[i] ?? "").trim(),
    nameAr: String(formData.getAll("zoneNameAr")[i] ?? "").trim(),
    feeQar: Number(formData.getAll("zoneFee")[i] ?? 0),
    etaDays: String(formData.getAll("zoneEta")[i] ?? "").trim(),
    etaDaysAr: String(formData.getAll("zoneEtaAr")[i] ?? "").trim(),
  }));

  for (const z of zones) {
    if (!z.name) back(to, undefined, "Every delivery zone needs a name.");
    if (!Number.isFinite(z.feeQar) || z.feeQar < 0) {
      back(to, undefined, `The fee for "${z.name}" must be zero or more.`);
    }
    if (!z.etaDays) {
      back(
        to,
        undefined,
        `Give "${z.name}" a delivery window. Only promise what the courier can actually meet.`,
      );
    }
  }

  await writeSettings({ deliveryZones: zones });
  revalidatePath("/", "layout");
  back(to, "Delivery zones saved.");
}

/* --- Product import ------------------------------------------------------ */

/**
 * Slugs and ids already taken, and whether each belongs to seeded sample
 * data. An import may replace a product it previously imported, but never
 * silently collide with a sample.
 */
async function existingCatalogue(): Promise<ExistingCatalogue> {
  const slugs = new Map<string, { id: string; isDemo: boolean }>();
  const ids = new Map<string, { slug: string; isDemo: boolean }>();
  for (const product of await internalProducts()) {
    slugs.set(product.slug, { id: product.id, isDemo: product.isDemo });
    ids.set(product.id, { slug: product.slug, isDemo: product.isDemo });
  }
  return { slugs, ids };
}

/** Reads the pasted text or the uploaded file, whichever the admin used. */
async function importDocument(formData: FormData): Promise<string> {
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) return (await file.text()).trim();
  return str(formData, "pasted");
}

/**
 * Validates an import and reports what it would do, without writing.
 *
 * The plan is rebuilt from the document on commit rather than trusted from
 * the browser, so what is written is always what the server itself read.
 */
async function previewImport(formData: FormData): Promise<ImportFormState> {
  const document = await importDocument(formData);
  if (!document) {
    return { phase: "idle", error: "Choose a file or paste your product data first." };
  }

  const settings = await readSettings();
  const plan = buildImportPlan(document, await existingCatalogue(), {
    brand: settings.businessName,
  });

  return {
    phase: "preview",
    document,
    plan: serialisePlan(plan),
    error: plan.fatal,
  };
}

/** Writes a validated import. Rows with errors are never written. */
async function commitImport(formData: FormData): Promise<ImportFormState> {
  const document = str(formData, "document");
  if (!document) {
    return { phase: "idle", error: "That import expired. Upload the file again." };
  }

  const mode = str(formData, "mode") === "replace" ? "replace" : "merge";
  const removeSamples = bool(formData, "removeSamples");

  const settings = await readSettings();
  const plan = buildImportPlan(document, await existingCatalogue(), {
    brand: settings.businessName,
  });

  if (plan.fatal) return { phase: "idle", error: plan.fatal };
  if (plan.errors.length > 0) {
    const rejected = new Set(plan.errors.map((e) => e.row)).size;
    return {
      phase: "preview",
      document,
      plan: serialisePlan(plan),
      error: `${rejected} row${rejected === 1 ? "" : "s"} still need fixing. Nothing was imported.`,
    };
  }
  if (plan.prepared.length === 0) {
    return { phase: "idle", error: "There was nothing to import." };
  }

  const outcome = await saveImportedProducts(
    plan.prepared.map((p) => p.product),
    mode,
  );

  if (removeSamples) await writeSettings({ showSampleProducts: false });

  invalidateOverrides();
  revalidatePath("/", "layout");

  return {
    phase: "done",
    outcome: {
      created: outcome.created,
      updated: outcome.updated,
      total: outcome.total,
      samplesHidden: removeSamples,
      warnings: plan.warnings.length,
    },
  };
}

/**
 * One entry point for the import screen: "preview" validates and reports,
 * "commit" writes. Both re-read the document server-side, so the browser
 * never decides what gets stored.
 */
export async function importProductsAction(
  _state: ImportFormState,
  formData: FormData,
): Promise<ImportFormState> {
  await requireAdmin();
  return str(formData, "intent") === "commit"
    ? commitImport(formData)
    : previewImport(formData);
}

/** Removes a single imported product. Sample products are not deletable. */
export async function deleteImportedProductAction(formData: FormData) {
  await requireAdmin();
  const id = str(formData, "id");
  const removed = id ? await deleteImportedProduct(id) : false;
  invalidateOverrides();
  revalidatePath("/", "layout");
  if (!removed) {
    back("/admin/products", undefined, "That product is seeded sample data, not an imported one. Hide the samples from the import screen instead.");
  }
  back("/admin/products", "Product removed.");
}

/** Switches the seeded sample products back on or off. */
export async function toggleSampleProductsAction(formData: FormData) {
  await requireAdmin();
  const show = bool(formData, "show");
  await writeSettings({ showSampleProducts: show });
  invalidateOverrides();
  revalidatePath("/", "layout");
  back(
    "/admin/products/import",
    show ? "Sample products are back in the catalogue." : "Sample products are hidden.",
  );
}

/**
 * Refresh the cached supplier reviews for every imported CJ product.
 *
 * Reviews are stored on the product row, not fetched per page view: CJ
 * rate-limits a free account to one request a second, which a storefront
 * cannot live with. This is the only thing that writes them, and it runs
 * when the operator asks.
 *
 * Deliberately gentle. One product at a time with a pause between, because
 * the alternative is tripping the account's rate limit and getting nothing.
 */
export async function refreshSupplierReviewsAction() {
  await requireAdmin();

  if (!isCjConfigured()) {
    back("/admin/products/import", "CJ is not connected, so there are no reviews to fetch.");
  }

  const products = await internalProducts();
  let checked = 0;
  let withReviews = 0;
  let total = 0;

  for (const product of products) {
    const url = product.supplier?.url ?? "";
    const pid = /-p-([^.]+)\.html/.exec(url)?.[1];
    if (!pid) continue;

    checked += 1;
    const reviews = await cjProductReviews(pid);
    await setSupplierReviews(product.id, reviews);
    if (reviews.length > 0) {
      withReviews += 1;
      total += reviews.length;
    }
    await new Promise((resolve) => setTimeout(resolve, 1100));
  }

  invalidateOverrides();
  revalidatePath("/", "layout");
  back(
    "/admin/products/import",
    checked === 0
      ? "No products have a supplier listing to read reviews from."
      : `Read ${total} reviews across ${withReviews} of ${checked} products.`,
  );
}

/* --- CJdropshipping ------------------------------------------------------ */

function cjSettings() {
  return {
    fxRate: Number(process.env.CJ_FX_TO_QAR ?? "1") || 1,
    markup: Number(process.env.CJ_DEFAULT_MARKUP ?? "2.6") || 2.6,
  };
}

/**
 * One entry point for the CJ panel: "search" lists candidates, "prepare"
 * turns one of them into an import document.
 *
 * Nothing here writes to the catalogue. A prepared product goes into the
 * ordinary import preview, through the ordinary validator, and is committed
 * by the ordinary button — so a supplier cannot put anything on the
 * storefront by a route a person could not have typed by hand.
 */
/**
 * Turns one CJ product into an import row.
 *
 * Three calls, because CJ spreads the facts across three endpoints: the
 * detail for names and images, the stock endpoint because the detail
 * carries no inventory on this account, and a freight quote because CJ's
 * shipping routinely costs more than the product.
 */
async function prepareOneCjProduct(
  pid: string,
  options: {
    category: CategorySlug;
    fxRate: number;
    markup: number;
    brand: string;
    destCountryCode: string;
    listedStock: number | null;
  },
): Promise<{ row: Record<string, string>; notes: string[]; reviews: CjReviewDigest | null }> {
  const detail = await cjProductDetail(pid);
  const vid = detail.variants?.[0]?.vid;

  // Reviews ride along in the same round trip, so the slowest part of
  // preparing a batch does not get slower for carrying them.
  const [stockFromCj, freight, reviews] = await Promise.all([
    vid ? cjVariantStock(vid) : Promise.resolve(null),
    vid
      ? cjFreightQuote({ vid, destCountryCode: options.destCountryCode })
      : Promise.resolve(null),
    cjReviewDigest(pid, detail.productNameEn || pid),
  ]);

  const { row, notes } = cjProductToRow(detail, {
    category: options.category,
    fxRate: options.fxRate,
    markup: options.markup,
    fallbackBrand: options.brand,
    knownStock: stockFromCj ?? options.listedStock ?? null,
    freightQar: freight ? Math.round(freight.usd * options.fxRate * 100) / 100 : null,
    freightMethod: freight?.method ?? null,
  });

  return {
    row: Object.fromEntries(
      Object.entries(row).filter(([, v]) => v !== ""),
    ) as Record<string, string>,
    notes,
    reviews,
  };
}

export async function cjPanelAction(
  _state: CjPanelState,
  formData: FormData,
): Promise<CjPanelState> {
  await requireAdmin();

  if (!isCjConfigured()) {
    return {
      phase: "idle",
      error:
        "CJdropshipping is not configured. Set CJ_API_KEY in the server environment and restart the app.",
    };
  }

  // Sync re-checks products already imported, so it needs no category.
  if (str(formData, "intent") === "sync") {
    const settings = await readSettings();
    const imported = await listImportedProducts();
    const syncable = cjSyncable(imported);

    if (syncable.length === 0) {
      return {
        phase: "idle",
        error: "No CJ products to check. Import one first.",
      };
    }

    const { report, updated } = await syncCjProducts(syncable, {
      fxRate: Number(process.env.CJ_FX_TO_QAR ?? "1") || 1,
      destCountryCode: settings.defaultCountry || "QA",
    });

    // Only the products we re-checked are written back; anything imported
    // from elsewhere is left exactly as it was.
    const byId = new Map(updated.map((p) => [p.id, p]));
    await saveImportedProducts(
      imported.map((p) => byId.get(p.id) ?? p),
      "replace",
    );
    invalidateOverrides();
    revalidatePath("/", "layout");

    return {
      phase: "synced",
      notice:
        report.changed === 0 && report.missing === 0
          ? `Checked ${report.checked} product${report.checked === 1 ? "" : "s"}. Nothing has changed at CJ.`
          : `Checked ${report.checked}. ${report.changed} changed, ${report.missing} no longer found.`,
      sync: {
        checked: report.checked,
        changed: report.changed,
        underwater: report.underwater,
        missing: report.missing,
        rows: report.changes.map((c) => ({
          name: c.name,
          found: c.found,
          costBefore: c.costBefore,
          costAfter: c.costAfter,
          stockBefore: c.stockBefore,
          stockAfter: c.stockAfter,
          price: c.price,
          underwater: c.underwater,
          note: c.note,
        })),
      },
    };
  }

  const category = str(formData, "category") as CategorySlug;
  if (!CATEGORIES.some((c) => c.slug === category)) {
    return {
      phase: "idle",
      error: "Choose which of your categories this belongs in — CJ's taxonomy is not yours.",
    };
  }

  const { fxRate, markup } = cjSettings();
  const settings = await readSettings();

  if (str(formData, "intent") === "prepare") {
    // One product or a tickbox full of them. Sourcing is done in batches —
    // you search a term, look down the stock column and take the four
    // worth having — and doing that one round trip at a time is how a
    // catalogue stays at one product.
    const pids = formData
      .getAll("pid")
      .map((v) => String(v))
      .filter(Boolean);
    if (pids.length === 0) return { phase: "idle", error: "No product was chosen." };

    const listed = new Map(
      formData
        .getAll("stockFor")
        .map((v) => String(v).split(":"))
        .filter((parts) => parts.length === 2)
        .map(([id, n]) => [id, Number(n)] as const),
    );

    const rows: Array<Record<string, string>> = [];
    const notes: string[] = [];
    const failed: string[] = [];
    const reviews: CjReviewDigest[] = [];

    for (const pid of pids) {
      try {
        const prepared = await prepareOneCjProduct(pid, {
          category,
          fxRate,
          markup,
          brand: settings.businessName,
          destCountryCode: settings.defaultCountry || "QA",
          listedStock: listed.get(pid) ?? null,
        });
        rows.push(prepared.row);
        if (prepared.reviews && prepared.reviews.count > 0) reviews.push(prepared.reviews);
        for (const note of prepared.notes) {
          // One copy of each kind of warning: fifteen identical lines
          // about the exchange rate teach nobody anything.
          if (!notes.includes(note)) notes.push(note);
        }
      } catch (err) {
        failed.push(`${pid}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (rows.length === 0) {
      return {
        phase: "idle",
        error: `CJ rejected every request. ${failed.join(" ")}`,
      };
    }

    return {
      phase: "prepared",
      category,
      keyword: str(formData, "keyword"),
      document: JSON.stringify(rows, null, 1),
      notes: failed.length > 0 ? [...notes, `Could not prepare: ${failed.join(" ")}`] : notes,
      reviews: reviews.sort((a, b) => (b.unhappyPercent ?? 0) - (a.unhappyPercent ?? 0)),
      notice:
        rows.length === 1
          ? `Prepared "${rows[0].name}". Review it below, edit anything, then check and import it.`
          : `Prepared ${rows.length} products. Review them below — the titles and descriptions are still CJ's, and those are the two things worth your own words.`,
    };
  }

  const keyword = str(formData, "keyword");
  if (keyword.length < 2) {
    return { phase: "idle", error: "Enter at least two characters to search for." };
  }

  try {
    // No countryCode: it filters to products warehoused in that country,
    // and there is no CJ warehouse in Qatar, so "QA" matches nothing.
    const list = await cjSearchProducts({ keyword, size: 20 });
    const found = cjListRows(list);
    return {
      phase: "results",
      keyword,
      category,
      error: null,
      // CJ's own count, so an empty screen can be told apart from a
      // response this code failed to read.
      totalRecords: typeof list?.totalRecords === "number" ? list.totalRecords : null,
      results: found.slice(0, 20).map((p) => {
        const raw = parseCjPrice(p.sellPrice);
        return {
          pid: String(p.id ?? p.pid ?? ""),
          name: tidyTitle(p.nameEn ?? ""),
          sku: p.sku ?? "",
          image: p.bigImage ?? null,
          supplierPrice: raw,
          priceQar: raw === null ? null : Math.round(raw * fxRate * markup * 100) / 100,
          inventory: p.totalVerifiedInventory ?? p.warehouseInventoryNum ?? null,
        };
      }),
    };
  } catch (err) {
    return {
      phase: "idle",
      error: `CJ rejected the search: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Places the supplier order for one of our orders.
 *
 * Deliberately a button someone presses, not something that happens when a
 * customer checks out. Cash on delivery means the money arrives at the
 * door, so buying the goods the instant an order appears would fund every
 * fake order anyone cares to place. A person looks at the order first.
 *
 * The CJ order is created UNPAID. Nothing is charged until someone pays it
 * in My CJ, which is a second deliberate step.
 */
export async function fulfilWithCjAction(formData: FormData) {
  await requireAdmin();

  const id = str(formData, "id");
  const to = `/admin/orders/${id}`;

  if (!isCjConfigured()) {
    back(to, undefined, "CJdropshipping is not configured, so there is nothing to send to.");
  }

  const order = await findOrderById(id);
  if (!order) back("/admin/orders", undefined, "That order no longer exists.");

  if (order.supplierOrder) {
    back(
      to,
      undefined,
      `This order was already sent to CJ as ${order.supplierOrder.orderId}. Re-sending would not create a second one, but check My CJ before trying again.`,
    );
  }

  const settings = await readSettings();

  // Work out which lines CJ can take before asking it for anything.
  const dryRun = await buildCjOrder(order, settings, "placeholder");
  if (!dryRun.request || !dryRun.sampleSku) {
    back(
      to,
      undefined,
      "No CJ products on this order. " +
        dryRun.skipped.map((s) => `${s.name}: ${s.reason}`).join(" "),
    );
  }

  const methods = await cjAvailableLogistics({
    sku: dryRun.sampleSku,
    destCountryCode: settings.defaultCountry || "QA",
  });
  if (methods.length === 0) {
    back(
      to,
      undefined,
      "CJ offers no shipping method for this product to Qatar, so the order cannot be placed. Check the product in My CJ.",
    );
  }

  const plan = await buildCjOrder(order, settings, methods[0]);
  if (!plan.request) back(to, undefined, "Could not build the supplier order.");

  try {
    const created = await cjCreateOrder(plan.request);
    const sandbox = cjSandboxMode();

    await updateOrder(id, {
      supplierOrder: {
        supplier: "cj",
        orderId: created.orderId ?? "(not returned)",
        orderNumber: created.orderNumber ?? order.reference,
        status: created.orderStatus ?? null,
        costUsd:
          typeof created.orderAmount === "number"
            ? created.orderAmount
            : typeof created.productAmount === "number"
              ? created.productAmount
              : null,
        shippingMethod: methods[0],
        sandbox,
        placedAt: new Date().toISOString(),
        skipped: plan.skipped,
      },
    });

    await appendOrderTimeline(
      id,
      order.status,
      sandbox
        ? `Sent to CJdropshipping SANDBOX as ${created.orderId ?? "?"} — not fulfilled.`
        : `Sent to CJdropshipping as ${created.orderId ?? "?"}, unpaid. Pay it in My CJ to release it.`,
    );

    revalidatePath(to);
    back(
      to,
      sandbox
        ? "Sent to CJ's sandbox. It exists in their system and will never ship — switch CJ_SANDBOX to 0 for real orders."
        : "Sent to CJ, unpaid. Pay it in My CJ to release it for picking.",
    );
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) throw err;
    back(
      to,
      undefined,
      `CJ refused the order: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/**
 * Reads a supplier order back from CJ: its status, and the tracking
 * number once one exists.
 *
 * What it writes, and what it leaves alone:
 *
 * - The tracking reference is filled in when CJ has one and we do not.
 *   An existing reference is never overwritten: somebody may have typed
 *   a better one in from an email.
 * - Fulfilment only moves forward. CJ reporting an earlier stage than the
 *   admin shows means a person knows something the API does not, and an
 *   integration should not argue with them.
 * - The customer-facing order status is not touched. What a customer is
 *   told their order is doing stays a decision a person makes.
 */
export async function refreshCjOrderAction(formData: FormData) {
  await requireAdmin();

  const id = str(formData, "id");
  const to = `/admin/orders/${id}`;

  const order = await findOrderById(id);
  if (!order) back("/admin/orders", undefined, "That order no longer exists.");
  if (!order.supplierOrder) {
    back(to, undefined, "This order has not been sent to CJ, so there is nothing to read back.");
  }

  const detail = await cjOrderDetail(order.supplierOrder.orderId);
  if (!detail) {
    back(to, undefined, "CJ did not return that order. It may have been cancelled at their end.");
  }

  const cjStatus = detail.orderStatus ?? null;
  const tracking = detail.trackNumber?.trim() || null;

  // Forward only: CREATED is behind SHIPPED, and a person who has already
  // marked an order further along knows something CJ's API does not.
  const RANK: Record<string, number> = {
    not_ordered: 0,
    ordered_from_supplier: 1,
    supplier_shipped: 2,
    received: 3,
    dispatched: 4,
  };
  const impliedFulfilment =
    cjStatus === "SHIPPED" || cjStatus === "DELIVERED"
      ? "supplier_shipped"
      : "ordered_from_supplier";
  const fulfilment =
    RANK[impliedFulfilment] > RANK[order.fulfilment] ? impliedFulfilment : order.fulfilment;

  const changes: string[] = [];
  if (cjStatus && cjStatus !== order.supplierOrder.status) {
    // CJ returns "" rather than null when it has not set a status yet, so
    // ?? alone leaves a gap in the sentence where a word should be.
    const was = order.supplierOrder.status?.trim() || "unknown";
    changes.push(`status ${was} → ${cjStatus}`);
  }
  if (tracking && !order.trackingRef) changes.push(`tracking ${tracking}`);
  if (fulfilment !== order.fulfilment) changes.push(`fulfilment → ${fulfilment}`);

  await updateOrder(id, {
    fulfilment: fulfilment as FulfilmentStatus,
    trackingRef: order.trackingRef || tracking,
    supplierOrder: {
      ...order.supplierOrder,
      status: cjStatus ?? order.supplierOrder.status,
      shippingMethod: detail.logisticName ?? order.supplierOrder.shippingMethod,
    },
  });

  if (changes.length > 0) {
    await appendOrderTimeline(id, order.status, `Read back from CJ: ${changes.join(", ")}.`);
  }

  revalidatePath(to);
  back(
    to,
    changes.length > 0
      ? `Updated from CJ: ${changes.join(", ")}.`
      : `CJ still reports this order as ${cjStatus ?? "unknown"}${
          tracking ? "" : ", with no tracking number yet"
        }.`,
  );
}
