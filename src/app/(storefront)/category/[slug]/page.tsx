import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/shop/catalog-view";
import { JsonLd } from "@/components/ui/json-ld";
import { productsInCategory } from "@/lib/catalog";
import { getDict } from "@/lib/server-locale";
import { parseShopQuery } from "@/lib/shop-query";
import { breadcrumbJsonLd, itemListJsonLd } from "@/lib/seo";
import { CATEGORIES, CATEGORY_BY_SLUG } from "@/data/categories";
import type { CategorySlug } from "@/lib/types";

/** Pre-render every category page — there are ten and they rarely change. */
export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = CATEGORY_BY_SLUG.get(slug as CategorySlug);
  if (!category) return { title: "Category not found" };

  // Title and description are written for Qatar search intent, which is the
  // market this store actually serves.
  return {
    title: `${category.name} in Qatar`,
    description: `${category.tagline} Shop ${category.name.toLowerCase()} online in Qatar with prices in QAR and delivery across the country.`,
    alternates: { canonical: `/category/${category.slug}` },
    openGraph: {
      title: `${category.name} in Qatar | DeckMyCar`,
      description: category.tagline,
      url: `/category/${category.slug}`,
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const category = CATEGORY_BY_SLUG.get(slug as CategorySlug);
  if (!category) notFound();

  const sp = await searchParams;
  const { locale, dict } = await getDict();
  const [query, source] = await Promise.all([
    parseShopQuery(sp),
    productsInCategory(category.slug),
  ]);

  const name = locale === "ar" ? category.nameAr : category.name;
  const tagline = locale === "ar" ? category.taglineAr : category.tagline;
  const basePath = `/category/${category.slug}`;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: dict.nav.home, path: "/" },
          { name: dict.shop.title, path: "/shop" },
          { name: category.name, path: basePath },
        ])}
      />
      <JsonLd data={itemListJsonLd(source, category.name)} />

      <CatalogView
        locale={locale}
        basePath={basePath}
        query={query}
        source={source}
        eyebrow={dict.sections.shopByCategory}
        title={name}
        subtitle={tagline}
        showCategoryFilter={false}
        crumbs={[
          { name: dict.nav.home, path: "/" },
          { name: dict.shop.title, path: "/shop" },
          { name, path: basePath },
        ]}
      />
    </>
  );
}
