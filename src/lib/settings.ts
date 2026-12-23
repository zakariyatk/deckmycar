import type { DeliveryZone, StoreSettings } from "./types";

/**
 * Default store configuration.
 *
 * Everything here is overridable from the admin Settings screen. The defaults
 * are deliberately conservative: no promise is made that the business has not
 * actually committed to yet (free delivery, card payments, VAT).
 */
export const DEFAULT_SETTINGS: StoreSettings = {
  businessName: "DeckMyCar",
  legalName: null,
  supportEmail: "support@deckmycar.com",

  // Set from the admin, or NEXT_PUBLIC_WHATSAPP_NUMBER. While this is empty the
  // WhatsApp button is hidden rather than linking to a number that isn't ours.
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  instagramHandle: "deckmycar",
  tiktokHandle: "deckmycar",

  currency: "QAR",
  defaultCountry: "QA",
  phoneCountryCode: "+974",

  // Qatar does not levy VAT on retail goods at the time of writing. Switch on
  // only if and when the business is actually registered to charge it.
  taxEnabled: false,
  taxRate: 0,
  taxLabel: "VAT",

  codFee: 0,
  codEnabled: true,

  // Stay false until a real Qatar-capable gateway is connected and tested.
  cardEnabled: false,
  applePayEnabled: false,

  // Null = no free-delivery claim anywhere on the site.
  freeDeliveryThreshold: null,

  /*
   * Delivery windows are TOTAL time from order to doorstep, because that is
   * how a customer reads them. Items ship per order from an overseas
   * supplier, so most of that time is international transit and the gap
   * between zones is small.
   *
   * These are conservative defaults for a parcel from China to Qatar.
   * Replace them with your courier's real figures in Admin → Settings
   * before taking real orders: a window you miss costs far more than a
   * long one you meet.
   */
  deliveryZones: [
    {
      id: "doha",
      name: "Doha & surrounding areas",
      nameAr: "الدوحة والمناطق المحيطة",
      feeQar: 20,
      etaDays: "2–4 weeks",
      etaDaysAr: "٢–٤ أسابيع",
    },
    {
      id: "greater-qatar",
      name: "Al Rayyan, Al Wakrah, Umm Salal, Al Khor",
      nameAr: "الريان، الوكرة، أم صلال، الخور",
      feeQar: 25,
      etaDays: "2–4 weeks",
      etaDaysAr: "٢–٤ أسابيع",
    },
    {
      id: "outer",
      name: "Al Shamal, Al Shahaniya, Dukhan, Mesaieed",
      nameAr: "الشمال، الشحانية، دخان، مسيعيد",
      feeQar: 35,
      etaDays: "3–5 weeks",
      etaDaysAr: "٣–٥ أسابيع",
    },
  ],

  announcements: [
    "Discover the latest car gadgets",
    "Upgrade your driving experience",
    "Delivery across Qatar — fees shown at checkout",
  ],
  announcementsAr: [
    "اكتشف أحدث إكسسوارات السيارات",
    "ارتقِ بتجربة القيادة",
    "توصيل في جميع أنحاء قطر — الرسوم تظهر عند الدفع",
  ],

  demoCatalogue: true,
  showSampleProducts: true,
};

/** Areas used for the checkout address picker. */
export const QATAR_AREAS: string[] = [
  "Doha — West Bay",
  "Doha — The Pearl",
  "Doha — Lusail",
  "Doha — Msheireb",
  "Doha — Al Sadd",
  "Doha — Bin Mahmoud",
  "Doha — Najma",
  "Doha — Old Airport",
  "Doha — Al Waab",
  "Doha — Aziziya",
  "Doha — Muntazah",
  "Doha — Madinat Khalifa",
  "Doha — Duhail",
  "Doha — Gharrafa",
  "Al Rayyan",
  "Al Wakrah",
  "Al Wukair",
  "Umm Salal",
  "Al Khor",
  "Al Daayen",
  "Lusail Marina",
  "Al Shamal",
  "Al Shahaniya",
  "Dukhan",
  "Mesaieed",
  "Other — specify in instructions",
];

/** Maps a selected area to its delivery zone. */
export function zoneForArea(area: string, settings: StoreSettings) {
  const a = area.toLowerCase();
  if (
    a.includes("shamal") ||
    a.includes("shahaniya") ||
    a.includes("dukhan") ||
    a.includes("mesaieed")
  ) {
    return settings.deliveryZones.find((z) => z.id === "outer") ?? settings.deliveryZones[0];
  }
  if (
    a.includes("rayyan") ||
    a.includes("wakrah") ||
    a.includes("wukair") ||
    a.includes("umm salal") ||
    a.includes("khor") ||
    a.includes("daayen")
  ) {
    return (
      settings.deliveryZones.find((z) => z.id === "greater-qatar") ??
      settings.deliveryZones[0]
    );
  }
  return settings.deliveryZones.find((z) => z.id === "doha") ?? settings.deliveryZones[0];
}

/**
 * The delivery window in the reader's language. Arabic falls back to the
 * English string when no Arabic one has been set, so a zone added in the
 * admin never shows an empty estimate.
 */
export function zoneEta(zone: DeliveryZone, locale: string): string {
  if (locale === "ar") return zone.etaDaysAr?.trim() || zone.etaDays;
  return zone.etaDays;
}
