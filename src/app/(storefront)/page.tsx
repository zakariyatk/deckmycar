import type { Metadata } from "next";
import Link from "next/link";

import { Hero } from "@/components/home/hero";
import { CategoryGrid } from "@/components/home/category-grid";
import { BrandStory, PromoBanner, WhySection } from "@/components/home/sections";
import { ProductGrid } from "@/components/product/product-grid";
import { ProductCarousel } from "@/components/product/product-carousel";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { SectionHeading, buttonClass } from "@/components/ui/primitives";
import { JsonLd } from "@/components/ui/json-ld";

import {
  allProducts,
  bestSellers,
  featuredProducts,
  newArrivals,
  ratingsFor,
} from "@/lib/catalog";
import { readSettings } from "@/lib/db";
import { getDict } from "@/lib/server-locale";
import { itemListJsonLd } from "@/lib/seo";
import { CATEGORIES } from "@/data/categories";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getDict();
  const ar = locale === "ar";
  return {
    title: ar
      ? "إكسسوارات وأجهزة السيارات في قطر"
      : "Car Accessories & Gadgets in Qatar",
    description: ar
      ? "تسوق إكسسوارات السيارات والأجهزة الذكية المتميزة في قطر — كاميرات داش، إضاءة LED، حوامل هواتف، معدات الدفع الرباعي، تحسينات داخلية والعناية بالسيارة. توصيل في جميع أنحاء قطر، بالريال القطري."
      : "Shop premium car accessories and smart gadgets in Qatar — dash cams, LED lighting, phone mounts, 4x4 recovery gear, interior upgrades and detailing. Delivered across Qatar, priced in QAR.",
    alternates: { canonical: "/" },
  };
}

export default async function HomePage() {
  const { locale, dict } = await getDict();
  const settings = await readSettings();

  const [trending, best, fresh, everything] = await Promise.all([
    featuredProducts(8),
    bestSellers(10),
    newArrivals(8),
    allProducts(),
  ]);

  // Genuine counts straight from the catalogue — not decoration.
  const counts: Record<string, number> = {};
  for (const category of CATEGORIES) {
    counts[category.slug] = everything.filter((p) => p.category === category.slug).length;
  }

  const ratings = ratingsFor([...trending, ...best, ...fresh]);

  return (
    <>
      <JsonLd data={itemListJsonLd(trending, "Trending products")} />

      <Hero dict={dict} backgroundImage={null} />

      {/* --- Shop by category --- */}
      <section id="categories" className="shell scroll-mt-24 py-16 lg:py-24">
        <SectionHeading
          eyebrow={dict.sections.explore}
          title={dict.sections.shopByCategory}
          subtitle={dict.sections.shopByCategorySub}
          action={
            <Link href="/shop" className={buttonClass("secondary", "md")}>
              {dict.nav.shopAll}
            </Link>
          }
        />
        <CategoryGrid dict={dict} locale={locale} counts={counts} />
      </section>

      {/* --- Trending ---
          Gated like the best-sellers rail below it. A shop with nothing
          featured yet would otherwise print "What drivers in Qatar are
          fitting right now" over empty space, beside a View all button
          leading nowhere. Feature products in the admin and it returns. */}
      {trending.length > 0 ? (
        <section className="shell py-16 lg:py-20">
          <SectionHeading
            eyebrow={dict.nav.bestSellers}
            title={dict.sections.trending}
            subtitle={dict.sections.trendingSub}
            action={
              <Link href="/shop?sort=featured" className={buttonClass("secondary", "md")}>
                {dict.common.viewAll}
              </Link>
            }
          />
          <ProductGrid products={trending} ratings={ratings} priorityCount={4} />
        </section>
      ) : null}

      {/* --- Best sellers rail --- */}
      {best.length > 0 ? (
        <section className="shell py-16 lg:py-20">
          <SectionHeading
            eyebrow={dict.nav.shopAll}
            title={dict.sections.bestSellers}
            subtitle={dict.sections.bestSellersSub}
            action={
              <Link href="/best-sellers" className={buttonClass("secondary", "md")}>
                {dict.common.viewAll}
              </Link>
            }
          />
          <ProductCarousel products={best} ratings={ratings} />
        </section>
      ) : null}

      {/* --- Why --- */}
      <section className="shell py-16 lg:py-20">
        <SectionHeading
          eyebrow={dict.tagline}
          title={dict.sections.why}
          align="center"
        />
        <WhySection dict={dict} />
      </section>

      {/* --- Promotional banner --- */}
      <section className="shell py-10 lg:py-14">
        <PromoBanner dict={dict} />
      </section>

      {/* --- New arrivals --- */}
      <section className="shell py-16 lg:py-20">
        <SectionHeading
          eyebrow={dict.common.new}
          title={dict.sections.newArrivals}
          subtitle={dict.sections.newArrivalsSub}
          action={
            <Link href="/new-arrivals" className={buttonClass("secondary", "md")}>
              {dict.common.viewAll}
            </Link>
          }
        />
        <ProductGrid products={fresh} ratings={ratings} />
      </section>

      {/* --- Brand story --- */}
      <section className="shell py-16 lg:py-24">
        <BrandStory dict={dict} settings={settings} />
      </section>

      <RecentlyViewed />
    </>
  );
}
