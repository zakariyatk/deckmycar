import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";
import { bestSellers } from "@/lib/catalog";
import { getDict } from "@/lib/server-locale";
import { parseShopQuery } from "@/lib/shop-query";

export const metadata: Metadata = {
  title: "Best Sellers — Car Accessories Qatar",
  description:
    "Our most popular car accessories and gadgets, delivered across Qatar.",
  alternates: { canonical: "/best-sellers" },
};

export default async function BestSellersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { locale, dict } = await getDict();
  const query = await parseShopQuery(sp);

  return (
    <CatalogView
      locale={locale}
      basePath="/best-sellers"
      query={query}
      source={await bestSellers(60)}
      eyebrow={dict.nav.shopAll}
      title={dict.sections.bestSellers}
      subtitle={dict.sections.bestSellersSub}
      crumbs={[
        { name: dict.nav.home, path: "/" },
        { name: dict.sections.bestSellers, path: "/best-sellers" },
      ]}
    />
  );
}
