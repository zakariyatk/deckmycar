import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * The live shop, as opposed to a preview deployment.
 *
 * A preview carries the sample catalogue and cannot take a real order, so
 * letting it into a search index would put placeholder products and prices
 * in front of people searching for the shop. Previews ask not to be crawled
 * at all; only the real origin is open.
 */
const PRODUCTION_HOSTS = ["deckmycar.com", "www.deckmycar.com"];

function isProductionSite(): boolean {
  try {
    return PRODUCTION_HOSTS.includes(new URL(SITE_URL).hostname);
  } catch {
    return false;
  }
}

export default function robots(): MetadataRoute.Robots {
  if (!isProductionSite()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          // Private or session-bound. None of it is useful in an index, and
          // the admin must never appear in one.
          "/admin",
          "/admin/",
          "/api/",
          "/cart",
          "/checkout",
          "/wishlist",
          "/account/",
          "/order/",
          // Faceted URLs multiply into thousands of near-duplicate pages.
          // The clean category and collection pages carry the same products.
          "/search",
          "/*?*sort=",
          "/*?*brand=",
          "/*?*min=",
          "/*?*max=",
          "/*?*page=",
          "/*?*tag=",
          "/*?*stock=",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
