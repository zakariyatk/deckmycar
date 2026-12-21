import type { RatingSummary, Review } from "./types";

/* =========================================================================
   Customer reviews
   -------------------------------------------------------------------------
   This list is EMPTY on purpose, and must stay empty until real customers
   leave real reviews.

   Fabricated reviews and invented star ratings are the fastest way to lose
   a customer's trust, and in most markets they are also unlawful. The
   storefront is built to render honestly with zero reviews: product cards
   show no stars, and product pages say "No reviews yet".

   When reviews go live, they should be written into this store only from an
   order that reached `delivered` status, which is what sets
   `verifiedPurchase`.
   ========================================================================= */

const REVIEWS: Review[] = [];

export function reviewsForProduct(productId: string): Review[] {
  return REVIEWS.filter((r) => r.productId === productId).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

const EMPTY_SUMMARY: RatingSummary = {
  average: null,
  count: 0,
  distribution: [0, 0, 0, 0, 0],
};

export function getRatingSummary(productId: string): RatingSummary {
  const list = reviewsForProduct(productId);
  if (list.length === 0) return EMPTY_SUMMARY;

  const distribution: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let total = 0;
  for (const r of list) {
    distribution[r.rating - 1] += 1;
    total += r.rating;
  }
  return {
    average: Math.round((total / list.length) * 10) / 10,
    count: list.length,
    distribution,
  };
}

/** Store-wide review count, used to decide whether to surface rating filters. */
export function totalReviewCount(): number {
  return REVIEWS.length;
}
