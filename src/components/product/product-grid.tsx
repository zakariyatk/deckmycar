import type { PublicProduct, RatingSummary } from "@/lib/types";
import { isNewArrival } from "@/lib/catalog";
import { ProductCard } from "./product-card";
import { cx } from "../ui/primitives";

export function ProductGrid({
  products,
  ratings,
  columns = 4,
  priorityCount = 0,
}: {
  products: PublicProduct[];
  ratings: Record<string, RatingSummary>;
  columns?: 3 | 4;
  /** Number of leading images to load eagerly (above the fold only). */
  priorityCount?: number;
}) {
  return (
    <div
      className={cx(
        "grid gap-4 sm:gap-5",
        "grid-cols-2",
        columns === 4
          ? "lg:grid-cols-3 xl:grid-cols-4"
          : "md:grid-cols-3",
      )}
    >
      {products.map((p, i) => (
        <ProductCard
          key={p.id}
          product={p}
          rating={ratings[p.id] ?? { average: null, count: 0, distribution: [0, 0, 0, 0, 0] }}
          isNew={isNewArrival(p)}
          priority={i < priorityCount}
        />
      ))}
    </div>
  );
}
