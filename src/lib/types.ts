/* =========================================================================
   DeckMyCar — domain types
   ========================================================================= */

export type CategorySlug =
  | "car-electronics"
  | "interior-accessories"
  | "exterior-accessories"
  | "car-lighting"
  | "phone-charging"
  | "car-cleaning-care"
  | "offroad-4x4"
  | "smart-car-gadgets"
  | "car-organizers"
  | "safety-emergency";

export interface Category {
  slug: CategorySlug;
  name: string;
  nameAr: string;
  tagline: string;
  taglineAr: string;
  /** Absolute image URL. Null renders the branded generated artwork instead. */
  image: string | null;
  /** Controls ordering on the homepage grid. */
  order: number;
}

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "preorder";

/**
 * How a product fits a vehicle. Never infer this — it must come from the
 * supplier's own specification sheet, otherwise leave it `unspecified`.
 */
export type FitmentKind = "universal" | "vehicle_specific" | "unspecified";

export interface Fitment {
  kind: FitmentKind;
  /** Free-text note straight from the supplier spec, e.g. "12V/24V vehicles". */
  note: string | null;
  /** Populated only for `vehicle_specific` items. */
  vehicles: Array<{
    make: string;
    model: string;
    /** Inclusive year range as stated by the supplier. */
    yearFrom: number;
    yearTo: number;
  }>;
}

export interface ProductSpec {
  label: string;
  value: string;
}

/** Supplier data. Server-side only — never serialised into a client payload. */
export interface SupplierInfo {
  name: string;
  sku: string;
  /** Supplier listing URL. Internal use only. */
  url: string | null;
  /** Landed cost per unit in QAR. Internal use only. */
  costQar: number;
  /** Supplier's own stated dispatch window, in days. */
  leadTimeDays: number | null;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  category: CategorySlug;
  brand: string;
  /** Selling price in QAR. */
  price: number;
  /**
   * Was-price in QAR. Set this ONLY when the product genuinely sold at that
   * price. Null means no discount badge is shown.
   */
  compareAtPrice: number | null;
  shortDescription: string;
  shortDescriptionAr: string;
  description: string;
  features: string[];
  specs: ProductSpec[];
  fitment: Fitment;
  images: string[];
  /**
   * A single product video: a direct .mp4 or .webm file, self-hosted or on
   * a configured host. Null when there is none, which is the normal case.
   * Not an embed — a YouTube iframe would load third-party tracking into
   * every product page.
   */
  video: string | null;

  /**
   * Reviews written by buyers of the supplier's original listing.
   *
   * Not this shop's customers. They are shown in their own section, after
   * any real ones, each labelled with the country and year it was written,
   * and they never contribute to the shop's own star rating or to the
   * AggregateRating in structured data, which has to be the site's own.
   */
  supplierReviews: SupplierReview[];
  stock: StockStatus;
  /** ISO date the product was listed. Drives "New Arrivals". */
  listedAt: string;
  /** Admin-controlled merchandising flags. */
  featured: boolean;
  bestSeller: boolean;
  /** Units sold. Genuine figure from the orders table; 0 until sales happen. */
  unitsSold: number;
  /** Set true for seeded sample data, false for real inventory. */
  isDemo: boolean;
  supplier: SupplierInfo;
}

/** The product shape that is safe to send to the browser. */
export type PublicProduct = Omit<Product, "supplier">;

export interface Review {
  id: string;
  productId: string;
  authorName: string;
  rating: 1 | 2 | 3 | 4 | 5;
  title: string;
  body: string;
  createdAt: string;
  /** Only reviews tied to a real delivered order are marked verified. */
  verifiedPurchase: boolean;
}

export interface RatingSummary {
  average: number | null;
  count: number;
  /** Index 0 = 1 star … index 4 = 5 stars. */
  distribution: [number, number, number, number, number];
}

/* --- Cart ---------------------------------------------------------------- */

export interface CartLine {
  productId: string;
  quantity: number;
}

export interface PricedCartLine {
  product: PublicProduct;
  quantity: number;
  lineTotal: number;
}

export interface CartTotals {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  codFee: number;
  tax: number;
  total: number;
  /** Amount still needed to reach free delivery, or null if not applicable. */
  freeDeliveryShortfall: number | null;
}

/* --- Orders -------------------------------------------------------------- */

export type PaymentMethod = "cod" | "card" | "apple_pay";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";

export type OrderStatus =
  | "placed"
  | "confirmed"
  | "processing"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type FulfilmentStatus =
  | "not_ordered"
  | "ordered_from_supplier"
  | "supplier_shipped"
  | "received"
  | "dispatched";

/** Qatari address. Zone / street / building is how addressing works here. */
export interface QatarAddress {
  fullName: string;
  /** Local number without country code, e.g. "33123456". */
  phone: string;
  email: string;
  area: string;
  zone: string;
  street: string;
  building: string;
  unit: string | null;
  instructions: string | null;
}

export interface OrderLine {
  productId: string;
  name: string;
  slug: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  /** Snapshot of supplier reference at time of order. Admin-only. */
  supplierSku: string | null;
}

export interface Order {
  id: string;
  /** Human-facing reference, e.g. DMC-7K3QP2. */
  reference: string;
  createdAt: string;
  updatedAt: string;
  customerId: string | null;
  address: QatarAddress;
  lines: OrderLine[];
  totals: CartTotals;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  fulfilment: FulfilmentStatus;
  discountCode: string | null;
  notes: string | null;
  /** Courier tracking reference once dispatched. */
  trackingRef: string | null;
  /** Append-only audit trail of status changes. */
  timeline: Array<{ at: string; status: OrderStatus; note: string | null }>;
  /**
   * The order placed with the supplier to fulfil this one, once someone
   * has placed it. Admin-only, like every other supplier field: it names
   * who we buy from and what we pay.
   */
  supplierOrder: SupplierOrder | null;
}

export interface SupplierOrder {
  supplier: "cj";
  /** The supplier's own order id. */
  orderId: string;
  /** What we sent as their order number: our own reference. */
  orderNumber: string;
  status: string | null;
  /** What the supplier says this costs us, in their currency. */
  costUsd: number | null;
  shippingMethod: string | null;
  /**
   * True when this went to the supplier's sandbox: it exists in their
   * system and will never be picked, packed or shipped.
   */
  sandbox: boolean;
  placedAt: string;
  /** Lines that could not be sent, and why — usually not a CJ product. */
  skipped: Array<{ productId: string; name: string; reason: string }>;
}

/* --- Customers ----------------------------------------------------------- */

export interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  defaultAddress: QatarAddress | null;
}

/* --- Marketing ----------------------------------------------------------- */

export type DiscountKind = "percent" | "fixed" | "free_delivery";

export interface DiscountCode {
  code: string;
  kind: DiscountKind;
  /** Percent (0-100) or fixed QAR amount. Ignored for free_delivery. */
  value: number;
  minSubtotal: number;
  /** ISO date, or null for no expiry. */
  expiresAt: string | null;
  usageLimit: number | null;
  timesUsed: number;
  active: boolean;
}

export interface NewsletterSubscriber {
  email: string;
  subscribedAt: string;
  locale: "en" | "ar";
}

export interface PromoBanner {
  id: string;
  headline: string;
  subhead: string;
  ctaLabel: string;
  ctaHref: string;
  active: boolean;
}

/* --- Settings ------------------------------------------------------------ */

export interface DeliveryZone {
  id: string;
  name: string;
  nameAr: string;
  feeQar: number;
  /** Delivery window shown to customers, e.g. "2–4 weeks". */
  etaDays: string;
  /** The same window in Arabic. Falls back to etaDays when blank. */
  etaDaysAr: string;
}

export interface StoreSettings {
  businessName: string;
  legalName: string | null;
  supportEmail: string;
  /** Digits only, international format. Empty string hides WhatsApp entirely. */
  whatsappNumber: string;
  instagramHandle: string;
  tiktokHandle: string;
  currency: "QAR";
  defaultCountry: "QA";
  phoneCountryCode: "+974";
  /** VAT is not currently levied on retail goods in Qatar. Off by default. */
  taxEnabled: boolean;
  taxRate: number;
  taxLabel: string;
  /** Cash-on-delivery handling fee in QAR. */
  codFee: number;
  codEnabled: boolean;
  /** Card / Apple Pay stay off until a real gateway is configured. */
  cardEnabled: boolean;
  applePayEnabled: boolean;
  /** Null disables the free-delivery promise entirely. */
  freeDeliveryThreshold: number | null;
  deliveryZones: DeliveryZone[];
  announcements: string[];
  announcementsAr: string[];
  /** When true the storefront marks the catalogue as sample data. */
  demoCatalogue: boolean;
  /**
   * Whether the seeded sample products are part of the live catalogue. Set
   * false by the importer once real products are loaded. They are hidden,
   * never deleted, so this is reversible.
   */
  showSampleProducts: boolean;
}

/** One review from the supplier's listing, kept only in the fields we show. */
export interface SupplierReview {
  text: string;
  /**
   * Photos the reviewer attached, as supplier URLs. Served through this
   * site's own image proxy so the supplier's hostname never reaches a
   * customer's browser.
   */
  images?: string[];
  rating: number;
  /** ISO 3166 country of the buyer, as the supplier recorded it. */
  country: string;
  /** ISO date. */
  date: string;
}
