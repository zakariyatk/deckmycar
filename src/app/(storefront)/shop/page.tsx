import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";
import { JsonLd } from "@/components/ui/json-ld";
import { allProducts } from "@/lib/catalog";
import { getDict } from "@/lib/server-locale";
import { parseShopQuery } from "@/lib/shop-query";
import { breadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Shop All Car Accessories in Qatar",
  description:
    "Browse every car accessory and gadget we stock — dash cams, LED lighting, phone mounts, interior upgrades, 4x4 recovery gear, car care and safety kit. Filter by category, brand and price in QAR.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { locale, dict } = await getDict();
  const query = await parseShopQuery(params);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: dict.nav.home, path: "/" },
          { name: dict.shop.title, path: "/shop" },
        ])}
      />
      <CatalogView
        locale={locale}
        basePath="/shop"
        query={query}
        source={await allProducts()}
        eyebrow={dict.sections.explore}
        title={dict.shop.title}
        subtitle={
          locale === "ar"
            ? "كل الإكسسوارات والأجهزة التي نوفرها، بأسعار بالريال القطري."
            : "Everything we stock, priced in QAR and delivered across Qatar."
        }
        crumbs={[
          { name: dict.nav.home, path: "/" },
          { name: dict.shop.title, path: "/shop" },
        ]}
      />
    </>
  );
}
