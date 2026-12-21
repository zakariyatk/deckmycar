import Link from "next/link";
import Image from "next/image";
import { CATEGORIES } from "@/data/categories";
import { ProductArt } from "../product/product-art";
import { ChevronRight } from "../ui/icons";
import { cx } from "../ui/primitives";
import type { Locale } from "@/lib/i18n/dictionary";
import type { Dict } from "@/lib/i18n/dictionary";

/**
 * Category cards. The first two cards are deliberately wider on large
 * screens — a uniform ten-card grid reads as a sitemap, while an uneven
 * rhythm reads as a storefront.
 */
export function CategoryGrid({
  dict,
  locale,
  counts,
}: {
  dict: Dict;
  locale: Locale;
  counts: Record<string, number>;
}) {
  const ordered = CATEGORIES.slice().sort((a, b) => a.order - b.order);

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:grid-cols-4">
      {ordered.map((category, i) => {
        const name = locale === "ar" ? category.nameAr : category.name;
        const tagline = locale === "ar" ? category.taglineAr : category.tagline;
        const feature = i < 2;
        const count = counts[category.slug] ?? 0;

        return (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            className={cx(
              "group relative flex overflow-hidden rounded-[14px] border border-line bg-card",
              "transition-all duration-300 hover:border-line-2",
              "hover:shadow-[0_24px_60px_-32px_rgba(0,0,0,0.9)]",
              feature && "lg:col-span-2",
            )}
          >
            {/* Artwork */}
            <div
              className={cx(
                "absolute inset-0 opacity-70 transition-all duration-500",
                "group-hover:scale-[1.05] group-hover:opacity-90",
              )}
            >
              {category.image ? (
                <Image
                  src={category.image}
                  alt=""
                  fill
                  sizes={feature ? "(max-width: 1024px) 50vw, 50vw" : "(max-width: 1024px) 50vw, 25vw"}
                  className="object-cover"
                />
              ) : (
                <ProductArt
                  seed={category.slug}
                  category={category.slug}
                  className="h-full w-full"
                />
              )}
            </div>

            {/* Legibility scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10" />

            {/* Content */}
            <div
              className={cx(
                "relative flex w-full flex-col justify-end gap-1.5 p-4",
                feature ? "min-h-[190px] lg:min-h-[220px] lg:p-6" : "min-h-[170px]",
              )}
            >
              {count > 0 ? (
                <p className="font-display text-[10px] uppercase tracking-[0.16em] text-gold">
                  {count} {count === 1 ? dict.shop.productSingular : dict.shop.products}
                </p>
              ) : null}

              <h3 className={cx("leading-tight", feature ? "text-lg lg:text-xl" : "text-[15px]")}>
                {name}
              </h3>

              <p className="line-clamp-2 text-[12.5px] leading-snug text-muted">{tagline}</p>

              <span className="mt-2 inline-flex items-center gap-1.5 font-display text-[10.5px] uppercase tracking-[0.16em] text-fg transition-colors group-hover:text-gold">
                {dict.sections.explore}
                <ChevronRight
                  width={13}
                  height={13}
                  className="transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                />
              </span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
