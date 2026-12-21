import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Arabic, Sora } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

import { AppProviders } from "@/components/providers";
import { readSettings } from "@/lib/db";
import { SITE_URL, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import type { Locale } from "@/lib/i18n/dictionary";

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sora",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const arabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

/**
 * Metadata follows the visitor's language cookie, so an Arabic visitor gets
 * an Arabic title, description and og:locale rather than English wrapped in
 * an RTL page. Keywords stay in both languages: people in Qatar search in
 * both, often in the same session.
 */
export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const locale: Locale = cookieStore.get("dmc_locale")?.value === "ar" ? "ar" : "en";
  const ar = locale === "ar";

  const title = ar
    ? "ديك ماي كار | إكسسوارات وأجهزة السيارات في قطر"
    : "DeckMyCar | Car Accessories & Gadgets in Qatar";

  const description = ar
    ? "اشترِ إكسسوارات سيارات وأجهزة ذكية متميزة في قطر. كاميرات داش، إضاءة LED، حوامل هواتف، معدات الدفع الرباعي، تحسينات داخلية والعناية بالسيارة — مع التوصيل في جميع أنحاء قطر."
    : "Buy premium car accessories and smart gadgets in Qatar. Dash cams, LED lighting, phone mounts, 4x4 recovery gear, interior upgrades and car care — delivered across Qatar.";

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: ar ? "%s | ديك ماي كار" : "%s | DeckMyCar" },
    description,
    keywords: [
      "car accessories Qatar",
      "buy car gadgets Qatar",
      "car interior accessories Qatar",
      "car electronics Qatar",
      "4x4 accessories Qatar",
      "car phone holders Qatar",
      "car accessories online Qatar",
      "dash cam Qatar",
      "LED headlights Qatar",
      "إكسسوارات سيارات قطر",
      "اكسسوارات سيارات الدوحة",
      "كاميرا داش قطر",
      "إضاءة سيارات قطر",
    ],
    applicationName: "DeckMyCar",
    authors: [{ name: "DeckMyCar" }],
    creator: "DeckMyCar",
    publisher: "DeckMyCar",
    alternates: {
      canonical: "/",
      languages: { en: "/", ar: "/" },
    },
    openGraph: {
      type: "website",
      siteName: "DeckMyCar",
      title,
      description: ar
        ? "إكسسوارات سيارات وأجهزة ذكية متميزة، تُوصَّل في جميع أنحاء قطر. زيّن سيارتك."
        : "Premium car accessories and smart gadgets, delivered across Qatar. Deck out your car.",
      url: SITE_URL,
      locale: ar ? "ar_QA" : "en_QA",
      alternateLocale: [ar ? "en_QA" : "ar_QA"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large" },
    },
    category: "shopping",
  };
}

export const viewport: Viewport = {
  themeColor: "#090b10",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("dmc_locale")?.value;
  const locale: Locale = cookieLocale === "ar" ? "ar" : "en";
  const settings = await readSettings();

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={`${sora.variable} ${inter.variable} ${arabic.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          type="application/ld+json"
          // Organization and WebSite markup: factual identity only, no
          // invented ratings or review counts.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              organizationJsonLd(settings),
              websiteJsonLd(),
            ]),
          }}
        />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-gold focus:px-5 focus:py-2.5 focus:font-display focus:text-[12px] focus:uppercase focus:tracking-widest focus:text-ink"
        >
          Skip to content
        </a>

        <AppProviders initialLocale={locale} settings={settings}>
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
