import "server-only";

import type {
  CjComment,
  CjReviewDigest,
  CjCreateOrderRequest,
  CjListProduct,
  CjCreateOrderResponse,
  CjEnvelope,
  CjListResponse,
  CjOrderDetail,
  CjProductDetail,
  CjTokens,
} from "./types";
import type { SupplierReview } from "@/lib/types";
import { readCjAuth, writeCjAuth } from "@/lib/db";

/* =========================================================================
   CJdropshipping API client
   -------------------------------------------------------------------------
   Written against https://developers.cjdropshipping.cn/en/api/api2/

   Three things about CJ's API shape this code exists to handle:

   1. Tokens last 180 days, and the token endpoint allows ONE call per
      second. Asking for a token per request would rate-limit the store
      within a page load, so tokens are persisted and reused, and refreshed
      before they expire rather than after a failure.

   2. The access token must never reach the browser. This module is
      server-only and nothing it returns carries the token.

   3. Creating an order and PAYING for an order are separate. This client
      never sends payType 2, which would spend the CJ account balance. It
      creates the order unpaid and leaves paying to a person in My CJ. An
      integration that could quietly spend money on a supplier's say-so is
      not one to run unattended.

   The client is inert until CJ_API_KEY is set: every call throws a
   CjNotConfigured, which the admin surfaces as "not configured" rather
   than as a failure. Nothing here pretends to work without credentials.
   ========================================================================= */

const BASE = "https://developers.cjdropshipping.com/api2.0/v1";

/** Refresh this long before the stated expiry, rather than on failure. */
const REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000;

export class CjNotConfigured extends Error {
  constructor() {
    super(
      "CJdropshipping is not configured. Set CJ_API_KEY in the server environment.",
    );
    this.name = "CjNotConfigured";
  }
}

export class CjApiError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly endpoint: string,
  ) {
    super(message);
    this.name = "CjApiError";
  }
}

export function isCjConfigured(): boolean {
  return Boolean(process.env.CJ_API_KEY?.trim());
}

/**
 * Whether orders go to CJ's sandbox. Defaults to sandbox: a misconfigured
 * production store placing real supplier orders is a worse failure than one
 * placing test orders, so the unsafe direction has to be chosen explicitly.
 */
export function cjSandboxMode(): boolean {
  return process.env.CJ_SANDBOX !== "0";
}

/* --- Tokens -------------------------------------------------------------- */

function expired(iso: string | undefined, marginMs = 0): boolean {
  if (!iso) return true;
  const at = Date.parse(iso.replace(" ", "T"));
  if (Number.isNaN(at)) return true;
  return at - marginMs <= Date.now();
}

/** In-flight token request, so concurrent callers do not stack up. */
let pending: Promise<string> | null = null;

async function fetchTokens(path: string, body: unknown): Promise<CjTokens> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const envelope = (await res.json()) as CjEnvelope<CjTokens>;
  if (!envelope.result || !envelope.data?.accessToken) {
    throw new CjApiError(
      envelope.message || `CJ returned ${res.status}`,
      envelope.code ?? res.status,
      path,
    );
  }
  return envelope.data;
}

async function accessToken(): Promise<string> {
  const apiKey = process.env.CJ_API_KEY?.trim();
  if (!apiKey) throw new CjNotConfigured();

  const stored = await readCjAuth();

  if (stored?.accessToken && !expired(stored.accessTokenExpiryDate, REFRESH_MARGIN_MS)) {
    return stored.accessToken;
  }

  if (pending) return pending;

  pending = (async () => {
    try {
      // A refresh token still in date avoids a fresh sign-in, which is the
      // call CJ rate-limits hardest.
      if (stored?.refreshToken && !expired(stored.refreshTokenExpiryDate)) {
        try {
          const refreshed = await fetchTokens("/authentication/refreshAccessToken", {
            refreshToken: stored.refreshToken,
          });
          await writeCjAuth(refreshed);
          return refreshed.accessToken;
        } catch {
          // Refresh can fail if the token was revoked. Fall through to a
          // full sign-in rather than leaving the store unable to talk to CJ.
        }
      }

      const fresh = await fetchTokens("/authentication/getAccessToken", { apiKey });
      await writeCjAuth(fresh);
      return fresh.accessToken;
    } finally {
      pending = null;
    }
  })();

  return pending;
}

/* --- Requests ------------------------------------------------------------ */

async function request<T>(
  path: string,
  init: { method?: "GET" | "POST"; query?: Record<string, string | number | undefined>; body?: unknown },
): Promise<T> {
  if (!isCjConfigured()) throw new CjNotConfigured();

  const token = await accessToken();

  const url = new URL(`${BASE}${path}`);
  for (const [key, value] of Object.entries(init.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "CJ-Access-Token": token,
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });

  let envelope: CjEnvelope<T>;
  try {
    envelope = (await res.json()) as CjEnvelope<T>;
  } catch {
    throw new CjApiError(`CJ returned ${res.status} with a non-JSON body`, res.status, path);
  }

  if (!envelope.result) {
    throw new CjApiError(
      envelope.message || `CJ returned code ${envelope.code}`,
      envelope.code ?? res.status,
      path,
    );
  }
  return envelope.data as T;
}

/**
 * Every review on a supplier's listing, in the shape the storefront stores.
 *
 * Cached into the product row by an admin refresh, never called from a page
 * render: CJ rate-limits a free account to one request a second.
 *
 * Reviews with no text are dropped. A bare star with no words says nothing
 * to a shopper and only pads the count.
 */
export async function cjProductReviews(pid: string): Promise<SupplierReview[]> {
  const out: SupplierReview[] = [];

  // Two pages is 100 reviews, which is far more than a product page shows
  // and keeps a refresh over the whole catalogue to a sane number of calls.
  for (const pageNum of [1, 2]) {
    let data: { total?: number; list?: CjComment[] } | null = null;
    try {
      data = await request<{ total?: number; list?: CjComment[] }>(
        "/product/productComments",
        { method: "GET", query: { pid, pageNum, pageSize: 50 } },
      );
    } catch {
      break;
    }

    const list = Array.isArray(data?.list) ? data.list : [];
    for (const c of list) {
      const text = (c.comment ?? "").replace(/\s+/g, " ").trim();
      const rating = typeof c.score === "number" ? c.score : null;
      if (!text || rating === null) continue;
      // A buyer's own photo of the thing, which is worth more than the
      // words beside it. Three is plenty for a thumbnail row.
      const images = (Array.isArray(c.commentUrls) ? c.commentUrls : [])
        .filter((u): u is string => typeof u === "string" && u.startsWith("https://"))
        .slice(0, 3);

      out.push({
        text: text.slice(0, 600),
        rating: Math.max(1, Math.min(5, Math.round(rating))),
        country: (c.countryCode ?? "").toUpperCase().slice(0, 2),
        date: (c.commentDate ?? "").slice(0, 10),
        ...(images.length ? { images } : {}),
      });
    }
    if (list.length < 50) break;
  }

  return out;
}

/**
 * The reviews on a supplier's listing, summarised for a sourcing decision.
 *
 * Never for the storefront. These are buyers of the original listing, in
 * other countries and other years, and showing them as this shop's reviews
 * would be a lie about the business -- see docs/CJDROPSHIPPING.md, which
 * records what the data actually looked like when it was checked.
 *
 * Returns null rather than throwing. A missing review is a missing nicety;
 * it must never be the reason an import fails.
 */
export async function cjReviewDigest(
  pid: string,
  name: string,
): Promise<CjReviewDigest | null> {
  try {
    const data = await request<{ total?: number; list?: CjComment[] }>(
      "/product/productComments",
      { method: "GET", query: { pid, pageNum: 1, pageSize: 50 } },
    );

    const list = Array.isArray(data?.list) ? data.list : [];
    const total = typeof data?.total === "number" ? data.total : list.length;
    if (total === 0) return { name, count: 0, average: null, unhappyPercent: null, lowest: [] };

    const scored = list.filter((c) => typeof c.score === "number");
    const average = scored.length
      ? Math.round((scored.reduce((sum, c) => sum + (c.score as number), 0) / scored.length) * 10) / 10
      : null;
    const unhappy = scored.filter((c) => (c.score as number) <= 3).length;

    const lowest = scored
      .slice()
      .sort((a, b) => (a.score as number) - (b.score as number))
      .filter((c) => (c.score as number) <= 3)
      .slice(0, 3)
      .map((c) => ({
        score: c.score as number,
        text: (c.comment ?? "").replace(/\s+/g, " ").trim().slice(0, 160),
        country: (c.countryCode ?? "").toUpperCase(),
        year: (c.commentDate ?? "").slice(0, 4),
      }))
      .filter((c) => c.text.length > 0);

    return {
      name,
      count: total,
      average,
      unhappyPercent: scored.length ? Math.round((unhappy / scored.length) * 100) : null,
      lowest,
    };
  } catch {
    return null;
  }
}

/**
 * Raw read of CJ's product reviews, envelope and all.
 *
 * Deliberately not routed through request(): this is a diagnostic. CJ's own
 * documentation shows this endpoint returning code 0 where the rest of the
 * API returns 200, and the point of the call is to see exactly what comes
 * back -- including the shape request() would reject before we could read it.
 *
 * Nothing in the storefront calls this. Reviews from a supplier's listing are
 * not this shop's customers, and showing them as if they were would be a lie
 * about the business. See docs/CJDROPSHIPPING.md.
 */
export async function cjProductCommentsRaw(
  pid: string,
  pageSize = 20,
): Promise<{ status: number; body?: unknown; bodyText?: string }> {
  if (!isCjConfigured()) throw new CjNotConfigured();
  const token = await accessToken();

  const url = new URL(`${BASE}/product/productComments`);
  url.searchParams.set("pid", pid);
  url.searchParams.set("pageNum", "1");
  url.searchParams.set("pageSize", String(pageSize));

  const res = await fetch(url, {
    method: "GET",
    headers: { "Content-Type": "application/json", "CJ-Access-Token": token },
    cache: "no-store",
  });

  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) as unknown };
  } catch {
    return { status: res.status, bodyText: text.slice(0, 2000) };
  }
}

/* --- Products ------------------------------------------------------------ */

export async function cjSearchProducts(options: {
  keyword?: string;
  page?: number;
  size?: number;
  /**
   * Warehouse country. Left unset on purpose when searching: CJ filters
   * the catalogue to products stocked in that country, and there is no CJ
   * warehouse in Qatar, so passing "QA" returns nothing at all. Shipping
   * destination is a question for the order, not the search.
   */
  countryCode?: string;
}): Promise<CjListResponse> {
  return request<CjListResponse>("/product/listV2", {
    query: {
      keyWord: options.keyword,
      page: Math.max(1, Math.min(1000, options.page ?? 1)),
      size: Math.max(1, Math.min(100, options.size ?? 20)),
      countryCode: options.countryCode,
    },
  });
}

/**
 * Pulls the product rows out of a list response.
 *
 * CJ's documented shape is data.content[].productList[], but the field
 * names differ between endpoint versions and accounts. Reading several
 * shapes means a working search is not reported as "no results" because
 * the payload was nested one level differently than the docs said.
 */
export function cjListRows(list: CjListResponse | null): CjListProduct[] {
  if (!list) return [];
  const fromContent = (list.content ?? []).flatMap((c) => c.productList ?? []);
  if (fromContent.length > 0) return fromContent;

  const loose = list as unknown as {
    list?: CjListProduct[];
    productList?: CjListProduct[];
    content?: CjListProduct[];
  };
  if (Array.isArray(loose.list)) return loose.list;
  if (Array.isArray(loose.productList)) return loose.productList;
  // content is sometimes the array itself rather than a wrapper.
  if (Array.isArray(loose.content) && loose.content.some((c) => "id" in c || "pid" in c)) {
    return loose.content as CjListProduct[];
  }
  return [];
}

/**
 * One product's detail, by CJ product id or by variant SKU.
 *
 * Sync needs the SKU form: an imported product stores the supplier SKU,
 * not CJ's internal product id, so that is the only handle we still hold
 * weeks after the import.
 */
export async function cjProductDetail(
  lookup: string | { pid?: string; variantSku?: string; productSku?: string },
): Promise<CjProductDetail> {
  const query = typeof lookup === "string" ? { pid: lookup } : lookup;
  return request<CjProductDetail>("/product/query", { query });
}

/**
 * Stock for one variant, from CJ's dedicated endpoint.
 *
 * /product/query does not carry inventory on every account — it comes back
 * with no `inventories` at all, even for products the catalogue listing
 * says are in stock. Asking here is the difference between knowing and
 * assuming, and assuming is how a shop sells what it cannot ship.
 *
 * Returns null when CJ will not say, which the caller must treat as
 * unknown rather than as available.
 */
export async function cjVariantStock(vid: string): Promise<number | null> {
  try {
    const data = await request<unknown>("/product/stock/queryByVid", { query: { vid } });
    const rows = Array.isArray(data) ? data : [data];
    let total = 0;
    let sawNumber = false;
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      for (const key of ["totalInventoryNum", "storageNum", "cjInventory", "totalInventory"]) {
        const v = r[key];
        if (typeof v === "number" && Number.isFinite(v)) {
          total += v;
          sawNumber = true;
          break;
        }
      }
    }
    return sawNumber ? total : null;
  } catch {
    // A stock lookup that fails must not fail the whole import; the caller
    // treats null as unknown and says so.
    return null;
  }
}

/* --- Freight ------------------------------------------------------------- */

export interface CjFreightOption {
  /** Carrier name, e.g. "CJPacket Ordinary". */
  method: string;
  /** Shipping cost in USD for the quantity asked about. */
  usd: number;
  /** CJ's own wording for the transit time, e.g. "12-50". No unit stated. */
  transit: string | null;
}

/**
 * The cheapest way CJ will ship one variant to a country.
 *
 * This exists because CJ's shipping routinely costs more than the product.
 * A 5.43 dollar camera ships for 7.41: pricing from the item alone put a
 * 51 QAR listing on a 47 QAR landed cost, a margin of about four riyals
 * where the admin claimed thirty-one.
 *
 * Returns null when CJ will not quote — a destination it does not serve,
 * or an item it will not ship — which the caller must surface rather than
 * treat as free shipping.
 */
export async function cjFreightQuote(options: {
  vid: string;
  destCountryCode: string;
  quantity?: number;
  startCountryCode?: string;
}): Promise<CjFreightOption | null> {
  try {
    const data = await request<unknown>("/logistic/freightCalculate", {
      method: "POST",
      body: {
        startCountryCode: options.startCountryCode ?? "CN",
        endCountryCode: options.destCountryCode,
        products: [{ vid: options.vid, quantity: options.quantity ?? 1 }],
      },
    });

    const rows = Array.isArray(data) ? data : [];
    const priced: CjFreightOption[] = [];
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const r = row as Record<string, unknown>;
      // totalPostageFee includes taxes and clearance where CJ charges them;
      // logisticPrice is carriage alone. Prefer the total: it is what the
      // money actually leaving the account will be.
      const raw = r.totalPostageFee ?? r.logisticPrice;
      const usd = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(usd) || usd <= 0) continue;
      priced.push({
        method: typeof r.logisticName === "string" ? r.logisticName : "CJ shipping",
        usd,
        transit: typeof r.logisticAging === "string" ? r.logisticAging : null,
      });
    }
    if (priced.length === 0) return null;
    return priced.reduce((cheapest, o) => (o.usd < cheapest.usd ? o : cheapest));
  } catch {
    return null;
  }
}

/**
 * The shipping methods CJ will actually use for one SKU to one country.
 *
 * createOrderV2 requires a logisticName, and an invented one is rejected.
 * This returns the names CJ itself offers, so the order carries a method
 * that exists for that product and that destination.
 */
export async function cjAvailableLogistics(options: {
  sku: string;
  destCountryCode: string;
  startCountryCode?: string;
}): Promise<string[]> {
  try {
    const data = await request<unknown>("/logistic/getAvailableLogistics", {
      method: "POST",
      body: {
        sku: options.sku,
        startCountryCode: options.startCountryCode ?? "CN",
        destCountryCode: options.destCountryCode,
      },
    });
    if (!Array.isArray(data)) return [];
    return data
      .map((row) =>
        row && typeof row === "object"
          ? (row as Record<string, unknown>).logisticsName
          : null,
      )
      .filter((name): name is string => typeof name === "string" && name.length > 0);
  } catch {
    return [];
  }
}

/* --- Orders -------------------------------------------------------------- */

/**
 * Creates an order at CJ **without paying for it**.
 *
 * payType is deliberately omitted, which CJ treats as 3: the order is
 * created with status CREATED and someone pays it in My CJ. Paying
 * automatically (payType 2) would let a bug, or a fraudulent order on the
 * storefront, spend real money with no person in the loop.
 */
export async function cjCreateOrder(
  order: Omit<CjCreateOrderRequest, "payType" | "isSandbox">,
): Promise<CjCreateOrderResponse> {
  return request<CjCreateOrderResponse>("/shopping/order/createOrderV2", {
    method: "POST",
    body: {
      ...order,
      isSandbox: cjSandboxMode() ? 1 : 0,
    } satisfies CjCreateOrderRequest,
  });
}

/**
 * Reads a CJ order back: its status, and the tracking number once there
 * is one.
 *
 * CJ's own id is the reliable handle. The docs say the parameter also
 * takes a "custom order id", but they do not commit to it meaning the
 * order number we sent, so this asks by the id CJ gave us.
 */
export async function cjOrderDetail(orderId: string): Promise<CjOrderDetail | null> {
  try {
    return await request<CjOrderDetail>("/shopping/order/getOrderDetail", {
      query: { orderId },
    });
  } catch {
    return null;
  }
}

/* --- Connection check ---------------------------------------------------- */

export interface CjConnectionResult {
  ok: boolean;
  detail: string;
  sandbox: boolean;
}

/**
 * Proves the credentials work, by asking for a token and one product. Used
 * by the admin so "connected" means a round trip actually happened, rather
 * than an environment variable being present.
 */
export async function cjCheckConnection(): Promise<CjConnectionResult> {
  if (!isCjConfigured()) {
    return {
      ok: false,
      detail: "CJ_API_KEY is not set in the server environment.",
      sandbox: cjSandboxMode(),
    };
  }
  try {
    const list = await cjSearchProducts({ keyword: "car", size: 1 });
    const found = list.content?.[0]?.productList?.length ?? 0;
    return {
      ok: true,
      detail: `Connected. A test search returned ${found} product${found === 1 ? "" : "s"}.`,
      sandbox: cjSandboxMode(),
    };
  } catch (err) {
    const message = err instanceof CjApiError ? `${err.message} (code ${err.code})` : String(err);
    return { ok: false, detail: `CJ rejected the request: ${message}`, sandbox: cjSandboxMode() };
  }
}
