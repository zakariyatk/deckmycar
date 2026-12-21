import type {
  CartTotals,
  DiscountCode,
  PaymentMethod,
  PricedCartLine,
  PublicProduct,
  StoreSettings,
} from "./types";

/** Money is handled in whole fils internally to avoid float drift. */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface TotalsInput {
  lines: PricedCartLine[];
  settings: StoreSettings;
  /** Null until the customer picks an area at checkout. */
  deliveryFee: number | null;
  paymentMethod?: PaymentMethod;
  discount?: DiscountCode | null;
}

/**
 * Single source of truth for order maths. Both the cart summary and the
 * server-side order endpoint call this, so a browser cannot submit a total
 * the server disagrees with.
 */
export function computeTotals({
  lines,
  settings,
  deliveryFee,
  paymentMethod = "cod",
  discount = null,
}: TotalsInput): CartTotals {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.lineTotal, 0));

  let discountAmount = 0;
  let deliveryOverride: number | null = null;

  if (discount && discount.active && subtotal >= discount.minSubtotal) {
    if (discount.kind === "percent") {
      discountAmount = round2((subtotal * discount.value) / 100);
    } else if (discount.kind === "fixed") {
      discountAmount = round2(Math.min(discount.value, subtotal));
    } else if (discount.kind === "free_delivery") {
      deliveryOverride = 0;
    }
  }

  const discountedSubtotal = round2(subtotal - discountAmount);

  // Free-delivery threshold is only applied when the business has actually
  // set one. Null means no free-delivery promise is made anywhere.
  const threshold = settings.freeDeliveryThreshold;
  const qualifiesFree = threshold !== null && discountedSubtotal >= threshold;

  let fee: number;
  if (deliveryFee === null) {
    fee = 0; // Not known until an area is selected.
  } else if (deliveryOverride !== null || qualifiesFree) {
    fee = 0;
  } else {
    fee = deliveryFee;
  }

  const codFee =
    paymentMethod === "cod" && settings.codEnabled ? round2(settings.codFee) : 0;

  const taxable = round2(discountedSubtotal + fee + codFee);
  const tax = settings.taxEnabled ? round2((taxable * settings.taxRate) / 100) : 0;

  const freeDeliveryShortfall =
    threshold !== null && !qualifiesFree && lines.length > 0
      ? round2(threshold - discountedSubtotal)
      : null;

  return {
    subtotal,
    deliveryFee: fee,
    discount: discountAmount,
    codFee,
    tax,
    total: round2(discountedSubtotal + fee + codFee + tax),
    freeDeliveryShortfall,
  };
}

/** Joins stored cart lines (ids + quantities) to product records. */
export function priceLines(
  lines: Array<{ productId: string; quantity: number }>,
  lookup: (id: string) => PublicProduct | undefined,
): PricedCartLine[] {
  const out: PricedCartLine[] = [];
  for (const line of lines) {
    const product = lookup(line.productId);
    if (!product) continue; // Silently drop products that no longer exist.
    const quantity = Math.max(1, Math.min(99, Math.floor(line.quantity)));
    out.push({
      product,
      quantity,
      lineTotal: round2(product.price * quantity),
    });
  }
  return out;
}

export function cartItemCount(lines: Array<{ quantity: number }>): number {
  return lines.reduce((n, l) => n + l.quantity, 0);
}
