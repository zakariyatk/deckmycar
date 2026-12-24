import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Customer,
  DiscountCode,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  Product,
  PromoBanner,
  StoreSettings,
  SupplierReview,
} from "../types";
import { DEFAULT_SETTINGS } from "../settings";
import type { CjStoredAuth, ImportOutcome, ProductOverride } from "./local-store";

/* =========================================================================
   Supabase storage
   -------------------------------------------------------------------------
   The same surface as local-store, backed by Postgres. `db/index.ts`
   chooses between them, so nothing above this layer knows which is in use.

   Everything here runs with the SERVICE ROLE key, which bypasses row level
   security. That is correct for a server that has already decided who is
   asking — the admin gate, or a checkout re-pricing an order — and it is
   also why this module is `server-only` and why the key must never be
   prefixed with NEXT_PUBLIC_. RLS remains the second line of defence for
   anything that reaches the database with a browser's own key.

   Reviews are not read here. The storefront shows ratings only where real
   reviews exist, and none do yet; wiring a half-empty reviews table in
   would put "no reviews yet" behind a query instead of behind the truth.
   ========================================================================= */

let cached: SupabaseClient | null = null;

function client(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be set.",
    );
  }
  cached = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

/**
 * What kind of key is in SUPABASE_SERVICE_ROLE_KEY.
 *
 * Getting this wrong is the easy mistake: the Supabase API page shows
 * several keys together and only one of them bypasses row level
 * security. The wrong one does not fail at startup — it fails later,
 * when a customer checks out, as "new row violates row-level security
 * policy". That is a 500 on the till.
 *
 * The key says what it is without a network call: a modern secret key is
 * prefixed, a legacy one is a JWT whose payload carries its role. So the
 * admin can report the problem in a sentence instead of leaving it to be
 * discovered by a shopper.
 */
export type SupabaseKeyKind =
  | { ok: true; kind: "secret" | "service_role" }
  | { ok: false; kind: string; detail: string };

export function describeServiceKey(): SupabaseKeyKind {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (!key) {
    return { ok: false, kind: "missing", detail: "SUPABASE_SERVICE_ROLE_KEY is not set." };
  }
  if (key.startsWith("sb_secret_")) return { ok: true, kind: "secret" };
  if (key.startsWith("sb_publishable_")) {
    return {
      ok: false,
      kind: "publishable",
      detail:
        "This is the publishable key, which is meant for browsers and obeys row level security. Writes will be refused. Use the service_role key, or create a secret key (sb_secret_…) in Supabase → Project Settings → API keys.",
    };
  }
  // A legacy key is a JWT: header.payload.signature, payload base64url.
  const parts = key.split(".");
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(
        Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
      ) as { role?: string };
      if (payload.role === "service_role") return { ok: true, kind: "service_role" };
      return {
        ok: false,
        kind: payload.role ?? "unknown",
        detail: `This key's role is "${payload.role ?? "unknown"}", not service_role. It obeys row level security, so writes will be refused. Copy the service_role key from Supabase → Project Settings → API keys.`,
      };
    } catch {
      return { ok: false, kind: "unreadable", detail: "The key looks like a JWT but could not be read." };
    }
  }
  return {
    ok: false,
    kind: "unrecognised",
    detail: "This does not look like a Supabase service_role or secret key.",
  };
}

/** Throws with the table named, so a failure says where it happened. */
function orThrow<T>(
  what: string,
  result: { data: unknown; error: { message: string } | null },
): T {
  if (result.error) throw new Error(`Supabase ${what}: ${result.error.message}`);
  return result.data as T;
}

/* --- Row shapes ---------------------------------------------------------- */

type Row = Record<string, unknown>;

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/* --- Settings ------------------------------------------------------------ */

export async function readSettings(): Promise<StoreSettings> {
  const { data, error } = await client()
    .from("store_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(`Supabase store_settings: ${error.message}`);
  // Merged over the defaults, so a setting added in code works before
  // anyone has saved the settings screen.
  return { ...DEFAULT_SETTINGS, ...((data?.data as Partial<StoreSettings>) ?? {}) };
}

export async function writeSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
  const next = { ...(await readSettings()), ...patch };
  const { error } = await client()
    .from("store_settings")
    .upsert({ id: 1, data: next, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Supabase store_settings: ${error.message}`);
  return next;
}

/* --- Orders -------------------------------------------------------------- */

function orderFromRows(o: Row, lines: Row[], events: Row[]): Order {
  return {
    id: String(o.id),
    reference: String(o.reference),
    createdAt: String(o.created_at),
    updatedAt: String(o.updated_at),
    customerId: (o.customer_id as string | null) ?? null,
    address: o.address as Order["address"],
    lines: lines.map((l) => ({
      productId: String(l.product_id ?? ""),
      name: String(l.name),
      slug: String(l.slug),
      unitPrice: num(l.unit_price_qar),
      quantity: num(l.quantity),
      lineTotal: num(l.line_total_qar),
      supplierSku: (l.supplier_sku as string | null) ?? null,
    })),
    totals: {
      subtotal: num(o.subtotal_qar),
      deliveryFee: num(o.delivery_qar),
      discount: num(o.discount_qar),
      codFee: num(o.cod_fee_qar),
      tax: num(o.tax_qar),
      total: num(o.total_qar),
      // Only meaningful while a cart is open; a placed order has nothing
      // left to reach.
      freeDeliveryShortfall: null,
    },
    paymentMethod: o.payment_method as Order["paymentMethod"],
    paymentStatus: o.payment_status as Order["paymentStatus"],
    status: o.status as OrderStatus,
    fulfilment: o.fulfilment as Order["fulfilment"],
    discountCode: (o.discount_code as string | null) ?? null,
    notes: (o.notes as string | null) ?? null,
    trackingRef: (o.tracking_ref as string | null) ?? null,
    supplierOrder: (o.supplier_order as Order["supplierOrder"]) ?? null,
    timeline: events.map((e) => ({
      at: String(e.created_at),
      status: e.status as OrderStatus,
      note: (e.note as string | null) ?? null,
    })),
  };
}

const ORDER_COLUMNS =
  "id, reference, customer_id, address, subtotal_qar, delivery_qar, discount_qar," +
  " cod_fee_qar, tax_qar, total_qar, payment_method, payment_status, status," +
  " fulfilment, discount_code, tracking_ref, notes, supplier_order, created_at, updated_at";

async function hydrate(rows: Row[]): Promise<Order[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => String(r.id));
  const db = client();
  const [lines, events] = await Promise.all([
    db.from("order_lines").select("*").in("order_id", ids),
    db.from("order_events").select("*").in("order_id", ids).order("created_at", { ascending: false }),
  ]);
  const linesBy = new Map<string, Row[]>();
  for (const l of orThrow<Row[]>("order_lines", lines) ?? []) {
    const k = String(l.order_id);
    linesBy.set(k, [...(linesBy.get(k) ?? []), l]);
  }
  const eventsBy = new Map<string, Row[]>();
  for (const e of orThrow<Row[]>("order_events", events) ?? []) {
    const k = String(e.order_id);
    eventsBy.set(k, [...(eventsBy.get(k) ?? []), e]);
  }
  return rows.map((o) =>
    orderFromRows(o, linesBy.get(String(o.id)) ?? [], eventsBy.get(String(o.id)) ?? []),
  );
}

export async function listOrders(): Promise<Order[]> {
  const res = await client()
    .from("orders")
    .select(ORDER_COLUMNS)
    .order("created_at", { ascending: false });
  return hydrate(orThrow<Row[]>("orders", res) ?? []);
}

export async function findOrderByReference(reference: string): Promise<Order | undefined> {
  const res = await client()
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("reference", reference)
    .maybeSingle();
  const row = orThrow<Row | null>("orders", res);
  return row ? (await hydrate([row]))[0] : undefined;
}

export async function findOrderById(id: string): Promise<Order | undefined> {
  const res = await client().from("orders").select(ORDER_COLUMNS).eq("id", id).maybeSingle();
  const row = orThrow<Row | null>("orders", res);
  return row ? (await hydrate([row]))[0] : undefined;
}

export async function insertOrder(order: Order): Promise<Order> {
  const db = client();
  const insert = await db.from("orders").insert({
    id: order.id,
    reference: order.reference,
    customer_id: order.customerId,
    address: order.address,
    subtotal_qar: order.totals.subtotal,
    delivery_qar: order.totals.deliveryFee,
    discount_qar: order.totals.discount,
    cod_fee_qar: order.totals.codFee,
    tax_qar: order.totals.tax,
    total_qar: order.totals.total,
    payment_method: order.paymentMethod,
    payment_status: order.paymentStatus,
    status: order.status,
    fulfilment: order.fulfilment,
    discount_code: order.discountCode,
    tracking_ref: order.trackingRef,
    notes: order.notes,
    supplier_order: order.supplierOrder,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
  });
  if (insert.error) throw new Error(`Supabase orders insert: ${insert.error.message}`);

  if (order.lines.length > 0) {
    const lines = await db.from("order_lines").insert(
      order.lines.map((l) => ({
        order_id: order.id,
        // A product deleted since the order was placed must not take the
        // order's history with it, so an unknown id is stored as null and
        // the name and price snapshot carry the record.
        product_id: l.productId || null,
        name: l.name,
        slug: l.slug,
        unit_price_qar: l.unitPrice,
        quantity: l.quantity,
        line_total_qar: l.lineTotal,
        supplier_sku: l.supplierSku,
      })),
    );
    if (lines.error) throw new Error(`Supabase order_lines: ${lines.error.message}`);
  }

  if (order.timeline.length > 0) {
    const events = await db.from("order_events").insert(
      order.timeline.map((t) => ({
        order_id: order.id,
        status: t.status,
        note: t.note,
        created_at: t.at,
      })),
    );
    if (events.error) throw new Error(`Supabase order_events: ${events.error.message}`);
  }

  return order;
}

export async function updateOrder(
  id: string,
  patch: Partial<Omit<Order, "id" | "lines" | "timeline">>,
): Promise<Order | undefined> {
  const columns: Row = { updated_at: new Date().toISOString() };
  if (patch.status !== undefined) columns.status = patch.status;
  if (patch.fulfilment !== undefined) columns.fulfilment = patch.fulfilment;
  if (patch.paymentStatus !== undefined) columns.payment_status = patch.paymentStatus;
  if (patch.trackingRef !== undefined) columns.tracking_ref = patch.trackingRef;
  if (patch.notes !== undefined) columns.notes = patch.notes;
  if (patch.supplierOrder !== undefined) columns.supplier_order = patch.supplierOrder;
  if (patch.discountCode !== undefined) columns.discount_code = patch.discountCode;

  const { error } = await client().from("orders").update(columns).eq("id", id);
  if (error) throw new Error(`Supabase orders update: ${error.message}`);
  return findOrderById(id);
}

export async function appendOrderTimeline(
  id: string,
  status: OrderStatus,
  note: string | null,
): Promise<void> {
  const db = client();
  const { error } = await db
    .from("order_events")
    .insert({ order_id: id, status, note, created_at: new Date().toISOString() });
  if (error) throw new Error(`Supabase order_events: ${error.message}`);
  await db.from("orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
}

/* --- Customers ----------------------------------------------------------- */

function customerFromRow(r: Row): Customer {
  return {
    id: String(r.id),
    fullName: String(r.full_name),
    email: String(r.email),
    phone: String(r.phone),
    createdAt: String(r.created_at),
    defaultAddress: (r.default_address as Customer["defaultAddress"]) ?? null,
  };
}

export async function listCustomers(): Promise<Customer[]> {
  const res = await client()
    .from("customers")
    .select("*")
    .order("created_at", { ascending: false });
  return (orThrow<Row[]>("customers", res) ?? []).map(customerFromRow);
}

export async function upsertCustomer(customer: Customer): Promise<Customer> {
  // Matched on lower(email), the same rule the unique index enforces, so a
  // returning customer is one record rather than one per order.
  const existing = await client()
    .from("customers")
    .select("*")
    .ilike("email", customer.email)
    .maybeSingle();
  if (existing.error) throw new Error(`Supabase customers: ${existing.error.message}`);

  if (existing.data) {
    const res = await client()
      .from("customers")
      .update({
        full_name: customer.fullName,
        phone: customer.phone,
        default_address: customer.defaultAddress,
      })
      .eq("id", existing.data.id)
      .select()
      .single();
    return customerFromRow(orThrow<Row>("customers update", res));
  }

  const res = await client()
    .from("customers")
    .insert({
      id: customer.id,
      full_name: customer.fullName,
      email: customer.email,
      phone: customer.phone,
      default_address: customer.defaultAddress,
      created_at: customer.createdAt,
    })
    .select()
    .single();
  return customerFromRow(orThrow<Row>("customers insert", res));
}

/* --- Discounts ----------------------------------------------------------- */

function discountFromRow(r: Row): DiscountCode {
  return {
    code: String(r.code),
    kind: r.kind as DiscountCode["kind"],
    value: num(r.value),
    minSubtotal: num(r.min_subtotal),
    expiresAt: (r.expires_at as string | null) ?? null,
    usageLimit: r.usage_limit === null ? null : num(r.usage_limit),
    timesUsed: num(r.times_used),
    active: Boolean(r.active),
  };
}

export async function listDiscounts(): Promise<DiscountCode[]> {
  const res = await client().from("discount_codes").select("*").order("code");
  return (orThrow<Row[]>("discount_codes", res) ?? []).map(discountFromRow);
}

export async function findDiscount(code: string): Promise<DiscountCode | undefined> {
  const res = await client().from("discount_codes").select("*").ilike("code", code).maybeSingle();
  const row = orThrow<Row | null>("discount_codes", res);
  return row ? discountFromRow(row) : undefined;
}

export async function saveDiscount(discount: DiscountCode): Promise<DiscountCode> {
  const res = await client()
    .from("discount_codes")
    .upsert({
      code: discount.code.toUpperCase(),
      kind: discount.kind,
      value: discount.value,
      min_subtotal: discount.minSubtotal,
      expires_at: discount.expiresAt,
      usage_limit: discount.usageLimit,
      times_used: discount.timesUsed,
      active: discount.active,
    })
    .select()
    .single();
  return discountFromRow(orThrow<Row>("discount_codes upsert", res));
}

export async function recordDiscountUse(code: string): Promise<void> {
  // Read-then-write would lose a count when two orders land together, so
  // the increment happens in the database.
  const { error } = await client().rpc("increment_discount_use", { p_code: code });
  if (error) throw new Error(`Supabase increment_discount_use: ${error.message}`);
}

export async function deleteDiscount(code: string): Promise<void> {
  const { error } = await client().from("discount_codes").delete().ilike("code", code);
  if (error) throw new Error(`Supabase discount_codes delete: ${error.message}`);
}

/* --- Products ------------------------------------------------------------ */

function productFromRows(p: Row, supplier: Row | undefined): Product {
  return {
    id: String(p.id),
    slug: String(p.slug),
    name: String(p.name),
    nameAr: (p.name_ar as string | null) ?? "",
    category: p.category_slug as Product["category"],
    brand: String(p.brand),
    price: num(p.price_qar),
    compareAtPrice: p.compare_at_qar === null ? null : num(p.compare_at_qar),
    shortDescription: (p.short_description as string | null) ?? "",
    shortDescriptionAr: (p.short_description_ar as string | null) ?? "",
    description: (p.description as string | null) ?? "",
    features: (p.features as string[]) ?? [],
    specs: (p.specs as Product["specs"]) ?? [],
    fitment: {
      kind: p.fitment_kind as Product["fitment"]["kind"],
      note: (p.fitment_note as string | null) ?? null,
      vehicles: (p.fitment_vehicles as Product["fitment"]["vehicles"]) ?? [],
    },
    images: (p.images as string[]) ?? [],
    video: (p.video as string | null) ?? null,
    supplierReviews: Array.isArray(p.supplier_reviews)
      ? (p.supplier_reviews as Product["supplierReviews"])
      : [],
    stock: p.stock as Product["stock"],
    listedAt: String(p.listed_at),
    featured: Boolean(p.featured),
    bestSeller: Boolean(p.best_seller),
    unitsSold: num(p.units_sold),
    isDemo: Boolean(p.is_demo),
    supplier: {
      name: supplier ? String(supplier.supplier_name) : "",
      sku: supplier ? String(supplier.supplier_sku) : "",
      url: (supplier?.supplier_url as string | null) ?? null,
      costQar: supplier ? num(supplier.cost_qar) : 0,
      leadTimeDays:
        supplier?.lead_time_days === null || supplier === undefined
          ? null
          : num(supplier.lead_time_days),
    },
  };
}

/**
 * Products stored in the database — the real catalogue.
 *
 * Named for the interface it replaces: on the JSON store these were the
 * "imported" products, as distinct from the sample products that live in
 * code. The distinction survives the move, because the samples still live
 * in code and are still switched off with one setting.
 */
export async function listImportedProducts(): Promise<Product[]> {
  const db = client();
  const [products, suppliers] = await Promise.all([
    db.from("products").select("*").order("listed_at", { ascending: false }),
    db.from("product_suppliers").select("*"),
  ]);
  const rows = orThrow<Row[]>("products", products) ?? [];
  const supplierBy = new Map(
    (orThrow<Row[]>("product_suppliers", suppliers) ?? []).map((s) => [String(s.product_id), s]),
  );
  return rows.map((p) => productFromRows(p, supplierBy.get(String(p.id))));
}

export async function saveImportedProducts(
  products: Product[],
  mode: "merge" | "replace",
): Promise<ImportOutcome> {
  const db = client();
  const before = new Set((await listImportedProducts()).map((p) => p.id));

  if (mode === "replace") {
    const keep = products.map((p) => p.id);
    const del =
      keep.length > 0
        ? await db.from("products").delete().not("id", "in", `(${keep.map((k) => `"${k}"`).join(",")})`)
        : await db.from("products").delete().neq("id", "");
    if (del.error) throw new Error(`Supabase products delete: ${del.error.message}`);
  }

  for (const p of products) {
    const up = await db.from("products").upsert({
      id: p.id,
      slug: p.slug,
      name: p.name,
      name_ar: p.nameAr || null,
      category_slug: p.category,
      brand: p.brand,
      price_qar: p.price,
      compare_at_qar: p.compareAtPrice,
      short_description: p.shortDescription || null,
      short_description_ar: p.shortDescriptionAr || null,
      description: p.description || null,
      features: p.features,
      specs: p.specs,
      fitment_kind: p.fitment.kind,
      fitment_note: p.fitment.note,
      fitment_vehicles: p.fitment.vehicles,
      images: p.images,
      video: p.video,
      // Only written when there is something to write. Upsert leaves an
      // omitted column alone on update, so re-importing a product keeps the
      // reviews already fetched for it instead of clearing them.
      ...(p.supplierReviews?.length ? { supplier_reviews: p.supplierReviews } : {}),
      stock: p.stock,
      featured: p.featured,
      best_seller: p.bestSeller,
      is_demo: p.isDemo,
      listed_at: p.listedAt,
      updated_at: new Date().toISOString(),
    });
    if (up.error) throw new Error(`Supabase products upsert: ${up.error.message}`);

    if (p.supplier?.sku) {
      const sup = await db.from("product_suppliers").upsert({
        product_id: p.id,
        supplier_name: p.supplier.name,
        supplier_sku: p.supplier.sku,
        supplier_url: p.supplier.url,
        cost_qar: p.supplier.costQar,
        lead_time_days: p.supplier.leadTimeDays,
        updated_at: new Date().toISOString(),
      });
      if (sup.error) throw new Error(`Supabase product_suppliers: ${sup.error.message}`);
    }
  }

  const after = await listImportedProducts();
  let created = 0;
  let updated = 0;
  for (const p of products) {
    if (before.has(p.id)) updated += 1;
    else created += 1;
  }
  return { created, updated, total: after.length };
}

/**
 * Replace a product's cached supplier reviews.
 *
 * Its own function rather than part of the import, because reviews come
 * from the supplier's API on a refresh the operator asks for, not from the
 * spreadsheet an operator types.
 */
export async function setSupplierReviews(
  id: string,
  reviews: SupplierReview[],
): Promise<boolean> {
  const res = await client()
    .from("products")
    .update({ supplier_reviews: reviews, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  return (orThrow<Row[]>("supplier reviews", res) ?? []).length > 0;
}

export async function deleteImportedProduct(id: string): Promise<boolean> {
  const res = await client().from("products").delete().eq("id", id).select("id");
  const rows = orThrow<Row[]>("products delete", res) ?? [];
  return rows.length > 0;
}

/* --- Supplier credentials ------------------------------------------------ */

export async function readCjAuth(): Promise<CjStoredAuth | null> {
  const res = await client()
    .from("supplier_credentials")
    .select("data")
    .eq("supplier", "cj")
    .maybeSingle();
  const row = orThrow<Row | null>("supplier_credentials", res);
  return (row?.data as CjStoredAuth) ?? null;
}

export async function writeCjAuth(auth: CjStoredAuth): Promise<void> {
  const { error } = await client().from("supplier_credentials").upsert({
    supplier: "cj",
    data: {
      accessToken: auth.accessToken,
      accessTokenExpiryDate: auth.accessTokenExpiryDate,
      refreshToken: auth.refreshToken,
      refreshTokenExpiryDate: auth.refreshTokenExpiryDate,
    },
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Supabase supplier_credentials: ${error.message}`);
}

export async function clearCjAuth(): Promise<void> {
  const { error } = await client().from("supplier_credentials").delete().eq("supplier", "cj");
  if (error) throw new Error(`Supabase supplier_credentials delete: ${error.message}`);
}

/* --- Newsletter ---------------------------------------------------------- */

export async function listSubscribers(): Promise<NewsletterSubscriber[]> {
  const res = await client()
    .from("newsletter_subscribers")
    .select("*")
    .order("subscribed_at", { ascending: false });
  return (orThrow<Row[]>("newsletter_subscribers", res) ?? []).map((r) => ({
    email: String(r.email),
    locale: r.locale as NewsletterSubscriber["locale"],
    subscribedAt: String(r.subscribed_at),
  }));
}

/** False when the address was already on the list. */
export async function addSubscriber(sub: NewsletterSubscriber): Promise<boolean> {
  const existing = await client()
    .from("newsletter_subscribers")
    .select("email")
    .ilike("email", sub.email)
    .maybeSingle();
  if (existing.error) throw new Error(`Supabase newsletter: ${existing.error.message}`);
  if (existing.data) return false;

  const { error } = await client().from("newsletter_subscribers").insert({
    email: sub.email,
    locale: sub.locale,
    subscribed_at: sub.subscribedAt,
  });
  if (error) throw new Error(`Supabase newsletter insert: ${error.message}`);
  return true;
}

export async function removeSubscriber(email: string): Promise<void> {
  const { error } = await client().from("newsletter_subscribers").delete().ilike("email", email);
  if (error) throw new Error(`Supabase newsletter delete: ${error.message}`);
}

/* --- Banners ------------------------------------------------------------- */

export async function listBanners(): Promise<PromoBanner[]> {
  const res = await client().from("promo_banners").select("*").order("sort_order");
  return (orThrow<Row[]>("promo_banners", res) ?? []).map((r) => ({
    id: String(r.id),
    headline: String(r.headline),
    // The app treats these as strings, using "" for absent, while the
    // column is nullable. Converting here keeps the null at the database
    // boundary instead of leaking it into every component.
    subhead: (r.subhead as string | null) ?? "",
    ctaLabel: (r.cta_label as string | null) ?? "",
    ctaHref: (r.cta_href as string | null) ?? "",
    active: Boolean(r.active),
  }));
}

export async function saveBanner(banner: PromoBanner): Promise<PromoBanner> {
  const { error } = await client().from("promo_banners").upsert({
    id: banner.id,
    headline: banner.headline,
    subhead: banner.subhead || null,
    cta_label: banner.ctaLabel || null,
    cta_href: banner.ctaHref || null,
    active: banner.active,
  });
  if (error) throw new Error(`Supabase promo_banners: ${error.message}`);
  return banner;
}

/* --- Product overrides --------------------------------------------------- */

/**
 * There are none.
 *
 * On the JSON store an override was an edit layered on top of a product
 * defined in code. In the database a product IS a row, so the admin edits
 * it directly and there is nothing to layer. The seeded sample products
 * stay in code and become read-only once Supabase is in use — they are
 * demonstration data meant to be switched off, not maintained.
 */
export async function listProductOverrides(): Promise<Record<string, ProductOverride>> {
  return {};
}

export async function saveProductOverride(
  productId: string,
  override: ProductOverride,
): Promise<void> {
  const patch: Row = { updated_at: new Date().toISOString() };
  if (override.name !== undefined) patch.name = override.name;
  if (override.price !== undefined) patch.price_qar = override.price;
  if (override.compareAtPrice !== undefined) patch.compare_at_qar = override.compareAtPrice;
  if (override.stock !== undefined) patch.stock = override.stock;
  if (override.featured !== undefined) patch.featured = override.featured;
  if (override.bestSeller !== undefined) patch.best_seller = override.bestSeller;
  if (override.shortDescription !== undefined) patch.short_description = override.shortDescription;
  if (override.description !== undefined) patch.description = override.description;
  if (override.images !== undefined) patch.images = override.images;
  if (override.video !== undefined) patch.video = override.video;

  const { error } = await client().from("products").update(patch).eq("id", productId);
  if (error) throw new Error(`Supabase products update: ${error.message}`);
}

/** Nothing to clear: an edit changed the row itself. */
export async function clearProductOverride(_productId: string): Promise<void> {
  void _productId;
}
