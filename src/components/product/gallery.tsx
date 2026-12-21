"use client";

import Image from "next/image";
import { useState } from "react";
import type { CategorySlug } from "@/lib/types";
import { ProductArt } from "./product-art";
import { cx } from "../ui/primitives";

/**
 * Product gallery. Falls back to generated artwork when a product has no
 * photography yet, and shows thumbnails only when there is more than one
 * real image to choose between.
 */
export function Gallery({
  images,
  name,
  slug,
  category,
}: {
  images: string[];
  name: string;
  slug: string;
  category: CategorySlug;
}) {
  const [active, setActive] = useState(0);
  const hasPhotos = images.length > 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-[16px] border border-line bg-ink-2">
        {hasPhotos ? (
          <Image
            key={images[active]}
            src={images[active]}
            alt={`${name} — image ${active + 1} of ${images.length}`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 560px"
            className="animate-fade-in object-cover"
          />
        ) : (
          <ProductArt seed={slug} category={category} className="h-full w-full" />
        )}
      </div>

      {images.length > 1 ? (
        <div className="grid grid-cols-5 gap-2.5">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1}`}
              aria-current={i === active}
              className={cx(
                "relative aspect-square overflow-hidden rounded-[10px] border transition-all",
                i === active
                  ? "border-gold"
                  : "border-line hover:border-line-2",
              )}
            >
              <Image
                src={src}
                alt=""
                fill
                sizes="110px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      {!hasPhotos ? (
        <p className="text-center text-[11.5px] leading-relaxed text-faint">
          Product photography is being prepared for this item.
        </p>
      ) : null}
    </div>
  );
}
