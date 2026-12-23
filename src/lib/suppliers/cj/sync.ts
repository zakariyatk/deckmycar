import "server-only";

import type { Product, StockStatus } from "@/lib/types";
import {
  cjFreightQuote,
  cjProductDetail,
  cjVariantStock,
} from "./client";
import { parseCjPrice, variantStock } from "./map";

/* =========================================================================
   Re-checking what CJ charges and what it has
   -------------------------------------------------------------------------
   A dropshipped catalogue goes stale quietly. The supplier raises a price
   or sells out, and the shop carries on advertising the old number until
   somebody notices — usually a customer.

   What this does and does not change is the whole design:

   - **Stock is applied.** If CJ has none, the product stops being
     orderable. That is a fact about the world, and leaving it wrong sells
     something that cannot ship.
   - **Supplier cost is applied.** It is what CJ charges; our opinion does
     not enter into it.
   - **The selling price is never touched.** That is a business decision,
     and an integration that quietly re-prices a shop overnight is one
     nobody can trust. Where the new cost has overtaken the price, the
     report says so loudly and leaves the choice where it belongs.
   ========================================================================= */

export interface CjSyncChange {
  productId: string;
  name: string;
  /** Null when CJ no longer recognises the SKU. */
  found: boolean;
  costBefore: number;
  costAfter: number | null;
  stockBefore: StockStatus;
  stockAfter: StockStatus | null;
  price: number;
  /** True when the selling price no longer covers the new landed cost. */
  underwater: boolean;
  note: string | null;
}

export interface CjSyncReport {
  checked: number;
  changed: number;
  underwater: number;
  missing: number;
  changes: CjSyncChange[];
}

function stockStatusFor(count: number | null): StockStatus {
  if (count === null) return "out_of_stock";
  if (count <= 0) return "out_of_stock";
  if (count < 10) return "low_stock";
  return "in_stock";
}

function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Products this sync knows how to re-check. */
export function cjSyncable(products: Product[]): Product[] {
  return products.filter(
    (p) => /cjdropshipping/i.test(p.supplier?.name ?? "") && Boolean(p.supplier?.sku),
  );
}

export async function syncCjProducts(
  products: Product[],
  options: { fxRate: number; destCountryCode: string },
): Promise<{ report: CjSyncReport; updated: Product[] }> {
  const changes: CjSyncChange[] = [];
  const updated: Product[] = [];

  for (const product of products) {
    const sku = product.supplier?.sku ?? "";
    const costBefore = product.supplier?.costQar ?? 0;

    let detail;
    try {
      detail = await cjProductDetail({ variantSku: sku });
    } catch {
      detail = null;
    }

    if (!detail || !detail.variants?.length) {
      changes.push({
        productId: product.id,
        name: product.name,
        found: false,
        costBefore,
        costAfter: null,
        stockBefore: product.stock,
        stockAfter: null,
        price: product.price,
        underwater: false,
        note: "CJ no longer returns this SKU. It may have been delisted — check before selling more.",
      });
      updated.push(product);
      continue;
    }

    const variant =
      detail.variants.find((v) => v.variantSku === sku) ?? detail.variants[0];
    const vid = variant?.vid ?? null;

    const itemUsd = parseCjPrice(variant?.variantSellPrice) ?? parseCjPrice(detail.sellPrice);
    const freight = vid
      ? await cjFreightQuote({ vid, destCountryCode: options.destCountryCode })
      : null;
    const stockCount =
      (vid ? await cjVariantStock(vid) : null) ?? variantStock(variant) ?? null;

    // Round the two parts the same way the importer does before adding
    // them. Rounding the sum instead drifts by a fillah, which would mark
    // every product as "changed" on every sync — a report that always
    // cries wolf is one nobody reads.
    const costAfter =
      itemUsd === null
        ? null
        : money(
            money(itemUsd * options.fxRate) +
              (freight ? money(freight.usd * options.fxRate) : 0),
          );
    const stockAfter = stockStatusFor(stockCount);

    const costMoved = costAfter !== null && Math.abs(costAfter - costBefore) >= 0.01;
    const stockMoved = stockAfter !== product.stock;
    const underwater = costAfter !== null && costAfter >= product.price;

    if (costMoved || stockMoved) {
      changes.push({
        productId: product.id,
        name: product.name,
        found: true,
        costBefore,
        costAfter,
        stockBefore: product.stock,
        stockAfter,
        price: product.price,
        underwater,
        note:
          freight === null && itemUsd !== null
            ? "CJ would not quote shipping this time, so the new cost is the item alone and is understated."
            : null,
      });
    }

    updated.push({
      ...product,
      stock: stockAfter,
      supplier: {
        ...product.supplier,
        costQar: costAfter ?? costBefore,
      },
    });
  }

  return {
    report: {
      checked: products.length,
      changed: changes.filter((c) => c.found).length,
      underwater: changes.filter((c) => c.underwater).length,
      missing: changes.filter((c) => !c.found).length,
      changes,
    },
    updated,
  };
}
