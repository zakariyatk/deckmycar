import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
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
