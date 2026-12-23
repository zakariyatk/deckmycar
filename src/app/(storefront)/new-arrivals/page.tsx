import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";
import { newArrivals } from "@/lib/catalog";
import { getDict } from "@/lib/server-locale";
import { parseShopQuery } from "@/lib/shop-query";

export const metadata: Metadata = {
  title: "New Arrivals — Car Accessories Qatar",
  description:
    "The latest car accessories and gadgets added to DeckMyCar, delivered across Qatar.",
  alternates: { canonical: "/new-arrivals" },
};

export default async function NewArrivalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { locale, dict } = await getDict();
  const query = { ...(await parseShopQuery(sp)), sort: "newest" as const };

  return (
    <CatalogView
      locale={locale}
      basePath="/new-arrivals"
      query={query}
      source={await newArrivals(60)}
      eyebrow={dict.common.new}
      title={dict.sections.newArrivals}
      subtitle={dict.sections.newArrivalsSub}
      crumbs={[
        { name: dict.nav.home, path: "/" },
        { name: dict.sections.newArrivals, path: "/new-arrivals" },
      ]}
    />
  );
}
