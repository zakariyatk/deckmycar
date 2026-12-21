import type { Category } from "@/lib/types";

export const CATEGORIES: Category[] = [
  {
    slug: "car-electronics",
    name: "Car Electronics",
    nameAr: "إلكترونيات السيارة",
    tagline: "Dash cams, displays, audio and head units.",
    taglineAr: "كاميرات، شاشات، صوتيات وأنظمة ترفيه.",
    image: null,
    order: 1,
  },
  {
    slug: "interior-accessories",
    name: "Interior Accessories",
    nameAr: "إكسسوارات داخلية",
    tagline: "Seat covers, mats, trims and comfort upgrades.",
    taglineAr: "أغطية مقاعد، دواسات، زخارف وتحسينات الراحة.",
    image: null,
    order: 2,
  },
  {
    slug: "exterior-accessories",
    name: "Exterior Accessories",
    nameAr: "إكسسوارات خارجية",
    tagline: "Covers, spoilers, guards and styling.",
    taglineAr: "أغطية، مثبتات هوائية، واقيات وتصميم خارجي.",
    image: null,
    order: 3,
  },
  {
    slug: "car-lighting",
    name: "Car Lighting",
    nameAr: "إضاءة السيارة",
    tagline: "LED upgrades, ambient kits and bars.",
    taglineAr: "إضاءة LED، أطقم إضاءة محيطية وكشافات.",
    image: null,
    order: 4,
  },
  {
    slug: "phone-charging",
    name: "Phone & Charging",
    nameAr: "الهاتف والشحن",
    tagline: "Mounts, fast chargers and cables.",
    taglineAr: "حوامل، شواحن سريعة وكابلات.",
    image: null,
    order: 5,
  },
  {
    slug: "car-cleaning-care",
    name: "Car Cleaning & Care",
    nameAr: "تنظيف والعناية بالسيارة",
    tagline: "Detailing kits, vacuums and coatings.",
    taglineAr: "أطقم تلميع، مكانس وطلاءات حماية.",
    image: null,
    order: 6,
  },
  {
    slug: "offroad-4x4",
    name: "4x4 & Off-Road",
    nameAr: "الدفع الرباعي والطرق الوعرة",
    tagline: "Recovery gear, racks and desert-ready kit.",
    taglineAr: "معدات إنقاذ، حمّالات وتجهيزات الصحراء.",
    image: null,
    order: 7,
  },
  {
    slug: "smart-car-gadgets",
    name: "Smart Car Gadgets",
    nameAr: "أجهزة ذكية للسيارة",
    tagline: "Trackers, diagnostics and connected tech.",
    taglineAr: "أجهزة تتبع، فحص وتقنيات متصلة.",
    image: null,
    order: 8,
  },
  {
    slug: "car-organizers",
    name: "Car Organizers",
    nameAr: "منظمات السيارة",
    tagline: "Boot storage, consoles and tidy solutions.",
    taglineAr: "تنظيم الصندوق، كونسولات وحلول الترتيب.",
    image: null,
    order: 9,
  },
  {
    slug: "safety-emergency",
    name: "Safety & Emergency",
    nameAr: "السلامة والطوارئ",
    tagline: "Jump starters, compressors and kits.",
    taglineAr: "أجهزة تشغيل، منافيخ وأطقم طوارئ.",
    image: null,
    order: 10,
  },
];

export const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((c) => [c.slug, c]));

export function categoryName(slug: string, locale: "en" | "ar" = "en"): string {
  const c = CATEGORY_BY_SLUG.get(slug as Category["slug"]);
  if (!c) return slug;
  return locale === "ar" ? c.nameAr : c.name;
}
