"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicProduct, RatingSummary } from "@/lib/types";
import { ProductCard } from "./product-card";
import { ChevronLeft, ChevronRight } from "../ui/icons";
import { cx } from "../ui/primitives";
import { useLocale } from "../providers";

/**
 * Horizontal product rail. Scrolls natively with touch/trackpad; the arrows
 * are a convenience for mouse and keyboard, and hide themselves when there is
 * nothing further to scroll to.
 */
export function ProductCarousel({
  products,
  ratings,
}: {
  products: PublicProduct[];
  ratings: Record<string, RatingSummary>;
}) {
  const { dir } = useLocale();
  const trackRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    // scrollLeft is negative in RTL on standards-compliant browsers.
    const pos = Math.abs(el.scrollLeft);
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(pos <= 4);
    setAtEnd(pos >= max - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateEdges();
    el.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updateEdges);
    return () => {
      el.removeEventListener("scroll", updateEdges);
      window.removeEventListener("resize", updateEdges);
    };
  }, [updateEdges]);

  function scrollBy(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    const amount = Math.max(260, el.clientWidth * 0.8);
    const signed = dir === "rtl" ? -direction : direction;
    el.scrollBy({ left: signed * amount, behavior: "smooth" });
  }

  return (
    <div className="relative">
      <div
        ref={trackRef}
        className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:gap-5 md:-mx-8 md:px-8 xl:-mx-12 xl:px-12"
      >
        {products.map((p) => (
          <div
            key={p.id}
            className="w-[calc(68%-0.5rem)] shrink-0 snap-start sm:w-[calc(42%-0.625rem)] lg:w-[calc(28%-0.9rem)] xl:w-[calc(22%-0.95rem)]"
          >
            <ProductCard
              product={p}
              rating={ratings[p.id] ?? { average: null, count: 0, distribution: [0, 0, 0, 0, 0] }}
              compact
            />
          </div>
        ))}
      </div>

      {/* Arrows */}
      <button
        type="button"
        onClick={() => scrollBy(-1)}
        aria-label="Scroll left"
        className={cx(
          "absolute -start-2 top-[34%] hidden h-10 w-10 items-center justify-center rounded-full",
          "border border-line-2 bg-ink/90 text-fg backdrop-blur transition-all duration-200",
          "hover:border-gold hover:text-gold md:flex",
          atStart && "pointer-events-none opacity-0",
        )}
      >
        <ChevronLeft className="rtl:rotate-180" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        aria-label="Scroll right"
        className={cx(
          "absolute -end-2 top-[34%] hidden h-10 w-10 items-center justify-center rounded-full",
          "border border-line-2 bg-ink/90 text-fg backdrop-blur transition-all duration-200",
          "hover:border-gold hover:text-gold md:flex",
          atEnd && "pointer-events-none opacity-0",
        )}
      >
        <ChevronRight className="rtl:rotate-180" />
      </button>
    </div>
  );
}
