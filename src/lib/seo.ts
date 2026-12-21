import type { PublicProduct, RatingSummary, StoreSettings } from "./types";
import { CATEGORY_BY_SLUG } from "@/data/categories";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://deckmycar.com"
).replace(/\/$/, "");

/* =========================================================================
   Structured data
   -------------------------------------------------------------------------
   Rule followed throughout: schema.org markup mirrors what is actually on
   the page. `aggregateRating` is emitted ONLY when real reviews exist —
   never as a default — because fabricated rating markup is both dishonest
   and a manual-action risk in Google Search.
   ========================================================================= */

export function organizationJsonLd(settings: StoreSettings) {
  const sameAs = [
    settings.instagramHandle
      ? `https://instagram.com/${settings.instagramHandle}`
      : null,
    settings.tiktokHandle ? `https://tiktok.com/@${settings.tiktokHandle}` : null,
  ].filter(Boolean);

  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${SITE_URL}/#organization`,
    name: settings.businessName,
    legalName: settings.legalName ?? undefined,
    url: SITE_URL,
    slogan: "Deck out your car.",
    description:
      "Premium automotive accessories and smart gadgets, delivered across Qatar.",
    email: settings.supportEmail || undefined,
    telephone: settings.whatsappNumber ? `+${settings.whatsappNumber}` : undefined,
    areaServed: { "@type": "Country", name: "Qatar" },
    address: { "@type": "PostalAddress", addressCountry: "QA" },
    currenciesAccepted: "QAR",
    paymentAccepted: [
      settings.codEnabled ? "Cash on Delivery" : null,
      settings.cardEnabled ? "Credit Card" : null,
    ]
      .filter(Boolean)
      .join(", "),
    sameAs: sameAs.length ? sameAs : undefined,
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: "DeckMyCar",
    inLanguage: ["en", "ar"],
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

function availabilityFor(stock: PublicProduct["stock"]): string {
  switch (stock) {
    case "in_stock":
      return "https://schema.org/InStock";
    case "low_stock":
      return "https://schema.org/LimitedAvailability";
    case "preorder":
      return "https://schema.org/PreOrder";
    default:
      return "https://schema.org/OutOfStock";
  }
}

export function productJsonLd(
  product: PublicProduct,
  rating: RatingSummary,
  settings: StoreSettings,
) {
  const category = CATEGORY_BY_SLUG.get(product.category);
  const url = `${SITE_URL}/product/${product.slug}`;

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name,
    description: product.shortDescription,
    sku: product.id,
    brand: { "@type": "Brand", name: product.brand },
    category: category?.name,
    url,
    image: product.images.length ? product.images : undefined,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "QAR",
      price: product.price.toFixed(2),
      availability: availabilityFor(product.stock),
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${SITE_URL}/#organization` },
      areaServed: { "@type": "Country", name: "Qatar" },
      ...(settings.deliveryZones.length
        ? {
            shippingDetails: settings.deliveryZones.map((z) => ({
              "@type": "OfferShippingDetails",
              shippingRate: {
                "@type": "MonetaryAmount",
                value: z.feeQar.toFixed(2),
                currency: "QAR",
              },
              shippingDestination: {
                "@type": "DefinedRegion",
                addressCountry: "QA",
                addressRegion: z.name,
              },
            })),
          }
        : {}),
    },
  };

  // Only when genuine reviews exist.
  if (rating.average !== null && rating.count > 0) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: rating.average,
      reviewCount: rating.count,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return data;
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

export function itemListJsonLd(products: PublicProduct[], listName: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: listName,
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/product/${p.slug}`,
      name: p.name,
    })),
  };
}

export function faqJsonLd(items: Array<{ q: string; a: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
