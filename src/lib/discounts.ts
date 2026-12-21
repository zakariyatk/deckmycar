import type { DiscountCode } from "./types";

/* =========================================================================
   Discount status
   -------------------------------------------------------------------------
   One definition of what makes a code usable, shared by the checkout (which
   enforces it) and the admin (which displays it). Keeping them apart would
   let the admin show a code as Active that checkout quietly rejects.
   ========================================================================= */

export type DiscountState = "active" | "inactive" | "expired" | "exhausted";

export function discountState(
  discount: DiscountCode,
  now: number = Date.now(),
): DiscountState {
  if (!discount.active) return "inactive";
  if (discount.expiresAt !== null && Date.parse(discount.expiresAt) < now) {
    return "expired";
  }
  if (discount.usageLimit !== null && discount.timesUsed >= discount.usageLimit) {
    return "exhausted";
  }
  return "active";
}

/** True when the code may be applied to an order of this subtotal. */
export function discountApplies(
  discount: DiscountCode,
  subtotal: number,
  now: number = Date.now(),
): boolean {
  return discountState(discount, now) === "active" && subtotal >= discount.minSubtotal;
}

export const DISCOUNT_STATE_LABEL: Record<DiscountState, string> = {
  active: "Active",
  inactive: "Off",
  expired: "Expired",
  exhausted: "Limit reached",
};

export const DISCOUNT_STATE_TONE: Record<
  DiscountState,
  "ok" | "neutral" | "bad" | "warn"
> = {
  active: "ok",
  inactive: "neutral",
  expired: "bad",
  exhausted: "warn",
};
