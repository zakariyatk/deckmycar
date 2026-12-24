import type { SupplierReview } from "./types";

/* =========================================================================
   Filtering delivery talk out of a supplier's reviews
   -------------------------------------------------------------------------
   These reviews were written by people who bought from the supplier, on the
   supplier's own shipping. When one of them praises delivery "in 2 weeks",
   a shopper skimming the page reads it as a promise from this shop, whose
   own window is two to four weeks. The label above the block says whose
   reviews these are; it cannot stop someone skimming.

   So any review that talks about shipping at all is dropped. Not the
   sentence -- the whole review, because a comment is not reliably
   splittable into sentences across a dozen scripts, and half a review is
   worse than none.

   The list covers the languages these reviews actually arrive in, which is
   most of them: Spanish, Portuguese, French, Russian, Ukrainian, Polish,
   Korean, Japanese, Hebrew, Arabic, Chinese, German, Italian, Turkish,
   Czech, Dutch and English.
   ========================================================================= */

const DELIVERY_TERMS = [
  // English
  "deliver", "delivery", "shipping", "shipped", "ship it", "arrived", "arrival",
  "postage", "courier", "post office", "tracking", "dispatch",
  "received", "recieved", "receive",
  // Spanish / Portuguese
  "envío", "envio", "entrega", "llegó", "llego", "llegar", "chegou", "frete",
  "recibí", "recibi", "recibido", "ricevuto", "otrzymał", "надісл",
  "demora", "tardó", "tardo",
  // French
  "livraison", "livré", "livree", "livrée", "colis", "reçu rapidement",
  // Italian
  "spedizione", "consegna", "arrivato", "arrivata",
  // German / Dutch
  "lieferung", "versand", "angekommen", "levering", "verzending", "bezorgd",
  // Russian / Ukrainian
  "доставка", "доставк", "отправ", "посылк", "посилк", "отримал", "получил",
  "прийш", "пришл", "пошт", "почт", "їхало", "ехало", "вислал", "надісл",
  // Polish / Czech / Romanian
  "dostawa", "wysyłka", "przesyłka", "doručen", "dodání", "livrare",
  // Turkish
  "kargo", "teslimat", "geldi",
  // Korean
  "배송", "도착", "배달",
  // Japanese
  "配送", "発送", "届い", "到着",
  // Chinese
  "物流", "快递", "发货", "收到",
  // Hebrew
  "משלוח", "הגיע",
  // Arabic
  "شحن", "توصيل", "وصل", "ارسال", "إرسال",
];

/**
 * Numbers next to a unit of time: "in 2 weeks", "23 дні", "2 semanas".
 * Delivery speed is the usual reason a review counts days, and this catches
 * the ones that never name shipping outright.
 */
const TIME_SPAN =
  /\d+\s*(day|days|week|weeks|día|dias|días|semana|semanas|jour|jours|semaine|semaines|giorni|settiman|tag|tage|woche|dag|dagen|дн|дні|днів|дней|недел|тижн|dni|tygod|zile|gün|hafta|일|주일|日|週|天|周|ימים|שבוע|يوم|أيام|اسبوع|أسبوع)/iu;

/** True when a review talks about shipping, in any of the languages seen. */
export function mentionsDelivery(text: string): boolean {
  const haystack = text.toLowerCase();
  if (DELIVERY_TERMS.some((term) => haystack.includes(term))) return true;
  return TIME_SPAN.test(text);
}

/* -------------------------------------------------------------------------
   Content that does not belong on a shop page at all
   -------------------------------------------------------------------------
   These reviews were written on a marketplace, under that marketplace's
   moderation, not ours. Reading the real ones turned up wartime political
   slogans, abuse aimed at a nationality, and the marketplace named outright
   in a refund dispute.

   None of that is a judgement on the people who wrote it. It is simply not
   ours to republish: a Qatari car accessories shop putting political
   invective on a product page owns that invective, and naming another
   marketplace on your own storefront tells a customer exactly where to buy
   it cheaper.

   A review earns its place by being about the product.
   ------------------------------------------------------------------------- */

const UNSUITABLE_TERMS = [
  // Other marketplaces: never advertise them on your own product page.
  "aliexpress", "ali express", "alibaba", "1688", "taobao", "ebay", "amazon",
  "wish.com",
  // Disputes with the supplier, which are not this shop's transactions.
  "scam", "estafa", "estafaron", "fraud", "refund", "reembolso", "no compren",
  "chargeback", "мошенник", "шахрай",
  // Wartime politics and national abuse, in the forms they actually arrived.
  "путін", "путин", "москал", "русские все", "росія терорист", "россия террорист",
  "слава україн", "слава украин", "підар", "пидар", "здохн", "терорист",
];

/** True when a review carries something that has no place on a shop page. */
export function isUnsuitable(text: string): boolean {
  const haystack = text.toLowerCase();
  return UNSUITABLE_TERMS.some((term) => haystack.includes(term));
}

/**
 * The reviews worth showing: the ones about the product, and nothing else.
 *
 * Each keeps the position it had in storage, because a reviewer's photo is
 * addressed by that position rather than by its URL -- see the review-image
 * route for why.
 */
export function withoutDeliveryTalk(
  reviews: SupplierReview[],
): Array<{ review: SupplierReview; index: number }> {
  return reviews
    .map((review, index) => ({ review, index }))
    .filter(({ review }) => !mentionsDelivery(review.text) && !isUnsuitable(review.text));
}
