import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import type {
  DiscountCode,
  Order,
  OrderLine,
  PaymentMethod,
  QatarAddress,
  StoreSettings,
} from "./types";
import { computeTotals, priceLines } from "./cart-math";
import { internalProductById, productsByIds } from "./catalog";
import { discountApplies } from "./discounts";
import { normaliseQatarMobile } from "./format";
import { zoneForArea } from "./settings";
import { findDiscount, insertOrder, recordDiscountUse, upsertCustomer } from "./db";
import { isPaymentGatewayConfigured } from "./db";

/* =========================================================================
   Order creation
   -------------------------------------------------------------------------
   Everything that decides what the customer pays happens here, on the
   server: unit prices, delivery fee, discount and totals. The browser sends
   product ids, quantities and an address — nothing else is trusted.
   ========================================================================= */

export interface OrderRequest {
  lines: Array<{ productId: string; quantity: number }>;
  address: QatarAddress;
  paymentMethod: PaymentMethod;
  discountCode?: string | null;
}

export type OrderResult =
  | { ok: true; order: Order }
  | { ok: false; status: number; error: string; field?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function reference(): string {
  // 6 display characters, unambiguous alphabet (no O/0/I/1).
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[bytes[i] % alphabet.length];
  return `DMC-${out}`;
}

export function validateAddress(
  input: unknown,
): { ok: true; address: QatarAddress } | { ok: false; error: string; field: string } {
  const raw = (input ?? {}) as Record<string, unknown>;

  const fullName = clean(raw.fullName, 120);
  if (fullName.length < 2) return { ok: false, error: "Enter your full name", field: "fullName" };

  const phone = normaliseQatarMobile(clean(raw.phone, 20));
  if (!phone) {
    return {
      ok: false,
      error: "Enter a valid Qatari mobile number",
      field: "phone",
    };
  }

  const email = clean(raw.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "Enter a valid email address", field: "email" };
  }

  const area = clean(raw.area, 120);
  if (!area) return { ok: false, error: "Select your area", field: "area" };

  // Qatari addressing is zone / street / building. All three are needed for
  // a courier to find the door.
  const zone = clean(raw.zone, 10);
  if (!/^\d{1,3}$/.test(zone)) {
    return { ok: false, error: "Enter your zone number", field: "zone" };
  }

  const street = clean(raw.street, 20);
  if (!street) return { ok: false, error: "Enter your street number", field: "street" };

  const building = clean(raw.building, 20);
  if (!building) {
    return { ok: false, error: "Enter your building number", field: "building" };
  }

  return {
    ok: true,
    address: {
      fullName,
      phone,
      email,
      area,
      zone,
      street,
      building,
      unit: clean(raw.unit, 60) || null,
      instructions: clean(raw.instructions, 400) || null,
    },
  };
}

export async function resolveDiscount(
  code: string | null | undefined,
  subtotal: number,
): Promise<DiscountCode | null> {
  if (!code) return null;
  const found = await findDiscount(code);
  if (!found) return null;
  // Same rule the admin displays, so the two can never disagree.
  return discountApplies(found, subtotal) ? found : null;
}

export async function createOrder(
  request: OrderRequest,
  settings: StoreSettings,
): Promise<OrderResult> {
  /* --- Payment method must actually be available ------------------------ */
  if (request.paymentMethod === "cod" && !settings.codEnabled) {
    return { ok: false, status: 400, error: "Cash on delivery is not available" };
  }
  if (request.paymentMethod === "card" || request.paymentMethod === "apple_pay") {
    // Refuse rather than pretend. No order is taken for a payment route that
    // cannot actually charge the customer.
    if (!isPaymentGatewayConfigured()) {
      return {
        ok: false,
        status: 503,
        error:
          "Card payments are not available yet. Please choose cash on delivery.",
      };
    }
    return {
      ok: false,
      status: 503,
      error:
        "Card payment flow is not implemented. Connect a payment provider before enabling this method.",
    };
  }

  /* --- Lines ------------------------------------------------------------ */
  if (!Array.isArray(request.lines) || request.lines.length === 0) {
    return { ok: false, status: 400, error: "Your cart is empty" };
  }
  if (request.lines.length > 50) {
    return { ok: false, status: 400, error: "Too many items in one order" };
  }

  // Re-price from the catalogue. The client's prices are ignored entirely.
  // The products are resolved first so that priceLines stays a pure,
  // synchronous function: the cart uses it in the browser too.
  const catalogue = await productsByIds(request.lines.map((l) => l.productId));
  const priceable = new Map(catalogue.map((p) => [p.id, p]));
  const priced = priceLines(request.lines, (id) => priceable.get(id));
  if (priced.length === 0) {
    return { ok: false, status: 400, error: "None of these products are available" };
  }

  const unavailable = priced.find((l) => l.product.stock === "out_of_stock");
  if (unavailable) {
    return {
      ok: false,
      status: 409,
      error: `${unavailable.product.name} is out of stock`,
    };
  }

  /* --- Address ---------------------------------------------------------- */
  const addressCheck = validateAddress(request.address);
  if (!addressCheck.ok) {
    return {
      ok: false,
      status: 400,
      error: addressCheck.error,
      field: addressCheck.field,
    };
  }
  const address = addressCheck.address;

  /* --- Money ------------------------------------------------------------ */
  const zone = zoneForArea(address.area, settings);
  const subtotal = priced.reduce((sum, l) => sum + l.lineTotal, 0);
  const discount = await resolveDiscount(request.discountCode, subtotal);

  const totals = computeTotals({
    lines: priced,
    settings,
    deliveryFee: zone?.feeQar ?? 0,
    paymentMethod: request.paymentMethod,
    discount,
  });

  /* --- Persist ---------------------------------------------------------- */
  const now = new Date().toISOString();

  // Supplier SKUs are snapshotted for fulfilment, read once rather than
  // once per line. They are stripped again before an order reaches a
  // browser.
  const internal = await Promise.all(
    priced.map((l) => internalProductById(l.product.id)),
  );
  const orderLines: OrderLine[] = priced.map((l, i) => ({
    productId: l.product.id,
    name: l.product.name,
    slug: l.product.slug,
    unitPrice: l.product.price,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
    supplierSku: internal[i]?.supplier.sku ?? null,
  }));

  const customer = await upsertCustomer({
    id: randomUUID(),
    fullName: address.fullName,
    email: address.email,
    phone: address.phone,
    createdAt: now,
    defaultAddress: address,
  });

  const order: Order = {
    id: randomUUID(),
    reference: reference(),
    createdAt: now,
    updatedAt: now,
    customerId: customer.id,
    address,
    lines: orderLines,
    totals,
    paymentMethod: request.paymentMethod,
    paymentStatus: "pending",
    status: "placed",
    fulfilment: "not_ordered",
    discountCode: discount?.code ?? null,
    notes: null,
    trackingRef: null,
    supplierOrder: null,
    timeline: [{ at: now, status: "placed", note: "Order received" }],
  };

  await insertOrder(order);
  // Counted after the order is written, so a code's usage limit is enforced
  // against orders that actually exist.
  if (discount) await recordDiscountUse(discount.code);
  return { ok: true, order };
}

/**
 * Strips internal fields before an order is returned to a customer.
 *
 * Two of them, and both matter:
 *
 * - `supplierSku` on each line, which names what we buy.
 * - `supplierOrder`, which carries the supplier's name, their order id,
 *   what we paid them and which lines we could not source. It is null
 *   until someone sends the order to CJ, which is exactly why a spread
 *   that forgot it looked harmless.
 *
 * Written as an explicit destructure so a field added to Order in future
 * is a decision here rather than an accident.
 */
export function toCustomerOrder(order: Order) {
  const { supplierOrder: _supplierOrder, ...customerFacing } = order;
  void _supplierOrder;
  return {
    ...customerFacing,
    lines: order.lines.map(({ supplierSku: _s, ...rest }) => {
      void _s;
      return rest;
    }),
  };
}
