import "server-only";

import type { Order, QatarAddress, StoreSettings } from "@/lib/types";
import { internalProductById } from "@/lib/catalog";
import type { CjCreateOrderRequest, CjOrderLine } from "./types";

/* =========================================================================
   Turning one of our orders into a CJ order
   -------------------------------------------------------------------------
   Two rules shape this file.

   **Only CJ lines go to CJ.** An order can hold a CJ product, a sample
   product and something you stock yourself. Sending the lot would have CJ
   reject the order, or worse, ship the wrong part of it. Anything that is
   not a CJ product is skipped by name and reason, and the admin shows the
   list, so a mixed order is visibly half-fulfilled rather than silently so.

   **A Qatari address is not a western one.** There are no postcodes and no
   street names worth the term: deliveries are made on zone, street and
   building numbers. Flattening that into CJ's single address line in the
   wrong order is how a parcel ends up in the wrong part of Doha.
   ========================================================================= */

export interface CjOrderPlan {
  request: Omit<CjCreateOrderRequest, "payType" | "isSandbox"> | null;
  lines: CjOrderLine[];
  skipped: Array<{ productId: string; name: string; reason: string }>;
  /** A CJ SKU from the order, for looking up shipping methods. */
  sampleSku: string | null;
}

/** Is this product one CJ can fulfil? */
async function cjSupplied(
  productId: string,
): Promise<{ ok: boolean; sku: string | null; why: string }> {
  const product = await internalProductById(productId);
  if (!product) {
    return { ok: false, sku: null, why: "The product is no longer in the catalogue." };
  }
  const supplier = product.supplier?.name ?? "";
  if (!/cjdropshipping/i.test(supplier)) {
    return {
      ok: false,
      sku: null,
      why: supplier ? `Supplied by ${supplier}, not CJ.` : "No supplier recorded.",
    };
  }
  const sku = product.supplier?.sku?.trim() || null;
  if (!sku) {
    return { ok: false, sku: null, why: "No CJ SKU recorded against this product." };
  }
  return { ok: true, sku, why: "" };
}

/**
 * Qatari addressing, flattened for a courier label.
 *
 * Building, street and zone, in that order, because that is the order a
 * driver reads them in. The area goes in CJ's city field, where a sorting
 * office expects a place name.
 */
export function formatQatarAddress(address: QatarAddress): string {
  const parts = [
    address.unit ? `${address.unit}` : null,
    `Building ${address.building}`,
    `Street ${address.street}`,
    `Zone ${address.zone}`,
    address.area,
  ].filter(Boolean);
  return parts.join(", ");
}

export async function buildCjOrder(
  order: Order,
  settings: StoreSettings,
  logisticName: string,
): Promise<CjOrderPlan> {
  const lines: CjOrderLine[] = [];
  const skipped: CjOrderPlan["skipped"] = [];
  let sampleSku: string | null = null;

  for (const line of order.lines) {
    const check = await cjSupplied(line.productId);
    if (!check.ok || !check.sku) {
      skipped.push({ productId: line.productId, name: line.name, reason: check.why });
      continue;
    }
    sampleSku ??= check.sku;
    lines.push({
      sku: check.sku,
      quantity: line.quantity,
      // Echoed back by CJ, so a shipment can be matched to our own line.
      storeLineItemId: `${order.reference}:${line.productId}`,
    });
  }

  if (lines.length === 0) {
    return { request: null, lines, skipped, sampleSku };
  }

  const address = order.address;
  return {
    lines,
    skipped,
    sampleSku,
    request: {
      // Our own reference. CJ returns the existing order if this is sent
      // twice, so pressing the button again cannot create a duplicate.
      orderNumber: order.reference,
      shippingCountryCode: settings.defaultCountry || "QA",
      shippingCountry: "Qatar",
      shippingCity: address.area,
      shippingAddress: formatQatarAddress(address),
      shippingCustomerName: address.fullName,
      shippingPhone: `${settings.phoneCountryCode}${address.phone}`,
      email: address.email,
      remark: address.instructions ?? undefined,
      logisticName,
      fromCountryCode: "CN",
      products: lines,
    },
  };
}
