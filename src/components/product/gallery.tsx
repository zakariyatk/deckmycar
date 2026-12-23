"use client";

import Image from "next/image";
import { useState } from "react";
import type { CategorySlug } from "@/lib/types";
import { ProductArt } from "./product-art";
import { cx } from "../ui/primitives";
import { PlayIcon } from "../ui/icons";

/* =========================================================================
   Product gallery
   -------------------------------------------------------------------------
   Falls back to generated artwork when a product has no photography, and
   shows thumbnails only when there is more than one thing to choose
   between.

   A video, when there is one, is the first slide. It is a plain <video>
   element playing a file we host, not an embedded player: an iframe from a
   video site would load third-party tracking into every product page, and
   this one is a shop, not a channel.

   It never autoplays. A clip that starts itself on a product page costs the
   customer data on a phone and tells them nothing they asked for.
   ========================================================================= */

interface Slide {
  kind: "video" | "image";
  src: string;
  /** 1-based position among the photos, ignoring the video. */
  imageNumber: number;
}

export function Gallery({
  images,
  video,
  name,
  slug,
  category,
}: {
  images: string[];
  video?: string | null;
  name: string;
  slug: string;
  category: CategorySlug;
}) {
  const slides: Slide[] = [
    ...(video ? [{ kind: "video" as const, src: video, imageNumber: 0 }] : []),
    ...images.map((src, i) => ({
      kind: "image" as const,
      src,
      imageNumber: i + 1,
    })),
  ];

  const [active, setActive] = useState(0);
  /**
   * Images that failed to load. A supplier URL that rotates, or a host
   * next/image will not fetch, used to leave a broken-image icon on the
   * page — worse than having no photo at all. A failure falls back to the
   * generated artwork instead.
   */
  const [broken, setBroken] = useState<Record<string, true>>({});
  const current = slides[active];
  const hasMedia = slides.length > 0;
  const photoCount = images.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-[16px] border border-line bg-ink-2">
        {!hasMedia ? (
          <ProductArt seed={slug} category={category} className="h-full w-full" />
        ) : current.kind === "video" ? (
          <video
            key={current.src}
            src={current.src}
            controls
            preload="metadata"
            playsInline
            className="h-full w-full bg-ink object-cover"
          >
            {/* Shown only if the browser cannot play the file at all. */}
            <a href={current.src}>Download the video for {name}</a>
          </video>
        ) : broken[current.src] ? (
          <ProductArt seed={slug} category={category} className="h-full w-full" />
        ) : (
          <Image
            key={current.src}
            src={current.src}
            alt={`${name} — image ${current.imageNumber} of ${photoCount}`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 560px"
            className="animate-fade-in object-cover"
            onError={() => setBroken((b) => ({ ...b, [current.src]: true }))}
          />
        )}
      </div>

      {slides.length > 1 ? (
        <div className="grid grid-cols-5 gap-2.5">
          {slides.map((slide, i) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={
                slide.kind === "video"
                  ? "Play the product video"
                  : `View image ${slide.imageNumber} of ${photoCount}`
              }
              aria-current={i === active}
              className={cx(
                "relative aspect-square overflow-hidden rounded-[10px] border transition-all",
                i === active ? "border-gold" : "border-line hover:border-line-2",
              )}
            >
              {slide.kind === "video" ? (
                <span className="flex h-full w-full items-center justify-center bg-ink-2 text-muted">
                  <PlayIcon width={20} height={20} />
                </span>
              ) : broken[slide.src] ? (
                <ProductArt seed={slug} category={category} className="h-full w-full" />
              ) : (
                <Image
                  src={slide.src}
                  alt=""
                  fill
                  sizes="110px"
                  className="object-cover"
                  onError={() => setBroken((b) => ({ ...b, [slide.src]: true }))}
                />
              )}
            </button>
          ))}
        </div>
      ) : null}

      {!hasMedia ? (
        <p className="text-center text-[11.5px] leading-relaxed text-faint">
          Product photography is being prepared for this item.
        </p>
      ) : null}
    </div>
  );
}
