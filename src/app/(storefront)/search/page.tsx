import type { Metadata } from "next";
import { CatalogView } from "@/components/shop/catalog-view";
import { searchProducts } from "@/lib/catalog";
import { getDict } from "@/lib/server-locale";
import { parseShopQuery } from "@/lib/shop-query";

export const metadata: Metadata = {
  title: "Search",
  // Search result pages carry no unique content worth indexing, and
  // indexing them invites thin-content penalties.
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { locale, dict } = await getDict();
  const query = await parseShopQuery(sp);
  const term = query.query ?? "";

  // searchProducts ranks by relevance; CatalogView then applies any extra
  // filters from the URL. The term stays in `query` so it is preserved in
  // every filter, sort and pagination link the page builds.
  const source = term ? await searchProducts(term, 200) : [];

  return (
    <CatalogView
      locale={locale}
      basePath="/search"
      query={query}
      source={source}
      eyebrow={dict.nav.search}
      title={term ? `${dict.search.results}: "${term}"` : dict.search.results}
      subtitle={
        term
          ? undefined
          : locale === "ar"
            ? "اكتب كلمة في شريط البحث أعلى الصفحة."
            : "Type a term into the search bar at the top of the page."
      }
      crumbs={[
        { name: dict.nav.home, path: "/" },
        { name: dict.search.results, path: "/search" },
      ]}
    />
  );
}
