/* =========================================================================
   CJdropshipping API 2.0 — response shapes
   -------------------------------------------------------------------------
   Written against the published documentation:

     https://developers.cjdropshipping.cn/en/api/api2/

   Every field here is one the docs name. Fields CJ returns that we do not
   use are deliberately left out rather than guessed at, and everything
   optional is typed optional, because a supplier API that changes shape
   should surface as a mapping decision rather than a crash.

   Nothing in this file is trusted: `map.ts` turns these into the same raw
   rows a CSV produces, and they then go through the ordinary import
   validator. A supplier cannot put a product on the storefront that a
   person could not have typed in by hand.
   ========================================================================= */

/** Every CJ response is wrapped in this envelope. */
export interface CjEnvelope<T> {
  code: number;
  result: boolean;
  message: string;
  data: T | null;
  requestId?: string;
}

/* --- Authentication ------------------------------------------------------ */

export interface CjTokens {
  openId?: string | number;
  accessToken: string;
  accessTokenExpiryDate: string;
  refreshToken: string;
  refreshTokenExpiryDate: string;
  createDate?: string;
}

/* --- Products ------------------------------------------------------------ */

/** One row of GET /product/listV2 — the search result shape. */
export interface CjListProduct {
  /** Product id. listV2 calls it `id`; the deprecated v1 called it `pid`. */
  id?: string;
  pid?: string;
  nameEn?: string;
  sku?: string;
  spu?: string;
  bigImage?: string;
  /** Supplier price. Currency follows the account, usually USD. */
  sellPrice?: string | number;
  nowPrice?: string | number;
  warehouseInventoryNum?: number;
  totalVerifiedInventory?: number;
}

export interface CjListResponse {
  content?: Array<{ productList?: CjListProduct[] }>;
  /** CJ caps this at 6000 however many matches exist. */
  totalRecords?: number;
  pageNum?: number;
  pageSize?: number;
}

export interface CjInventory {
  countryCode?: string;
  totalInventory?: number;
  cjInventory?: number;
  factoryInventory?: number;
  verifiedWarehouse?: string;
}

export interface CjVariant {
  vid?: string;
  pid?: string;
  variantSku?: string;
  variantNameEn?: string;
  variantKey?: string;
  variantSellPrice?: string | number;
  variantWeight?: string | number;
  inventories?: CjInventory[];
}

/** GET /product/query — the detail shape. */
export interface CjProductDetail {
  pid?: string;
  productNameEn?: string;
  productSku?: string;
  bigImage?: string;
  productImageSet?: string[];
  sellPrice?: string | number;
  productWeight?: string | number;
  categoryName?: string;
  description?: string;
  variants?: CjVariant[];
}

/* --- Orders -------------------------------------------------------------- */

export interface CjOrderLine {
  /** CJ variant id. Either this or `sku` must be present. */
  vid?: string;
  sku?: string;
  quantity: number;
  /** Our own line reference, echoed back by CJ. */
  storeLineItemId?: string;
}

export interface CjCreateOrderRequest {
  /** Our order reference. Re-sending the same one returns the existing order. */
  orderNumber: string;
  shippingCountryCode: string;
  shippingCountry: string;
  shippingProvince?: string;
  shippingCity: string;
  shippingAddress: string;
  shippingAddress2?: string;
  shippingCustomerName: string;
  shippingPhone?: string;
  shippingZip?: string;
  email?: string;
  remark?: string;
  logisticName: string;
  fromCountryCode: string;
  products: CjOrderLine[];
  /**
   * Omitted or 3: create the order without paying for it. 2 would pay from
   * the CJ balance immediately. This integration never sends 2 — see
   * client.ts for why.
   */
  payType?: 2 | 3;
  /** 1 routes the order to CJ's sandbox instead of production. */
  isSandbox?: 0 | 1;
}

export interface CjCreateOrderResponse {
  orderId?: string;
  orderNumber?: string;
  orderStatus?: string;
  productAmount?: number;
  postageAmount?: number;
  orderAmount?: number;
  actualPayment?: number;
  logisticsMiss?: boolean;
}

/** GET /shopping/order/getOrderDetail — reading an order back. */
export interface CjOrderDetail {
  orderId?: string;
  orderNum?: string;
  cjOrderId?: string;
  /**
   * CREATED, IN_CART, UNPAID, PENDING, PROCESSING, UNSHIPPED, SHIPPED,
   * DELIVERED or CANCELLED. UNSHIPPED is refined by subStatus.
   */
  orderStatus?: string;
  subStatus?: string | null;
  logisticName?: string | null;
  /** The carrier's tracking reference, once there is one. */
  trackNumber?: string | null;
  trackingProvider?: string | null;
  /** Carrier page, or 17track as a fallback. Null without a number. */
  trackingUrl?: string | null;
  orderAmount?: number;
  currency?: string;
  isSandbox?: boolean;
}

/* --- What this integration hands back ------------------------------------ */

/** A CJ product reduced to what the import pipeline needs. */
export interface CjProductSummary {
  pid: string;
  name: string;
  sku: string;
  image: string | null;
  /** Supplier price in CJ's currency, before conversion. */
  supplierPrice: number | null;
  inventory: number | null;
}

/** One review as CJ returns it, from the supplier's own listing. */
export interface CjComment {
  commentId?: number;
  comment?: string | null;
  score?: number | null;
  countryCode?: string | null;
  commentDate?: string | null;
  commentUser?: string | null;
  commentUrls?: string[] | null;
}

/**
 * What the buyers of a supplier's listing said, reduced to what helps a
 * sourcing decision.
 *
 * These people are not this shop's customers, so none of this reaches the
 * storefront. It exists so a bad product can be spotted before it is listed.
 */
export interface CjReviewDigest {
  name: string;
  count: number;
  average: number | null;
  /** Share of reviews at three stars or below, as a percentage. */
  unhappyPercent: number | null;
  /** The lowest-scored comments: the ones actually worth reading. */
  lowest: { score: number; text: string; country: string; year: string }[];
}
