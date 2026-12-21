import type { PublicProduct } from "./types";

/* =========================================================================
   WhatsApp links
   -------------------------------------------------------------------------
   The number is NOT hard-coded anywhere. It comes from store settings (or
   NEXT_PUBLIC_WHATSAPP_NUMBER). Every helper here returns null when no
   number is set, and every caller hides its button on null — so the site
   never shows a WhatsApp button that leads to a number we don't own.
   ========================================================================= */

/** Strips to digits and rejects anything that can't be a real number. */
export function normaliseWhatsappNumber(raw: string): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

export function whatsappLink(number: string, message: string): string | null {
  const digits = normaliseWhatsappNumber(number);
  if (!digits) return null;
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function productEnquiryMessage(
  product: PublicProduct,
  locale: "en" | "ar",
  siteUrl: string,
): string {
  const name = locale === "ar" ? product.nameAr || product.name : product.name;
  const url = `${siteUrl.replace(/\/$/, "")}/product/${product.slug}`;
  if (locale === "ar") {
    return `مرحباً ديك ماي كار، لدي استفسار عن هذا المنتج:\n${name}\n${url}`;
  }
  return `Hi DeckMyCar, I have a question about this product:\n${name}\n${url}`;
}

export function fitmentEnquiryMessage(
  product: PublicProduct,
  locale: "en" | "ar",
  siteUrl: string,
): string {
  const name = locale === "ar" ? product.nameAr || product.name : product.name;
  const url = `${siteUrl.replace(/\/$/, "")}/product/${product.slug}`;
  if (locale === "ar") {
    return `مرحباً، هل هذا المنتج يناسب سيارتي؟\n${name}\n${url}\n\nسيارتي: (النوع / الموديل / سنة الصنع)`;
  }
  return `Hi, will this fit my car?\n${name}\n${url}\n\nMy car: (make / model / year)`;
}

export function orderEnquiryMessage(
  lines: Array<{ name: string; quantity: number }>,
  total: string,
  locale: "en" | "ar",
): string {
  const items = lines.map((l) => `• ${l.name} × ${l.quantity}`).join("\n");
  if (locale === "ar") {
    return `مرحباً ديك ماي كار، أود الطلب عبر واتساب:\n\n${items}\n\nالإجمالي التقريبي: ${total}`;
  }
  return `Hi DeckMyCar, I'd like to order via WhatsApp:\n\n${items}\n\nApproximate total: ${total}`;
}
