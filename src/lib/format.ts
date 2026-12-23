/** Currency and number formatting. Qatar-first. */

const QAR = new Intl.NumberFormat("en-QA", {
  style: "decimal",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const QAR_AR = new Intl.NumberFormat("ar-QA", {
  style: "decimal",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `1,249.00 QAR` — currency code trails the amount, as is conventional here. */
export function money(amount: number, locale: "en" | "ar" = "en"): string {
  const n = locale === "ar" ? QAR_AR.format(amount) : QAR.format(amount);
  return locale === "ar" ? `${n} ر.ق` : `${n} QAR`;
}

/** Short form without decimals, for dense admin tables. */
export function moneyShort(amount: number): string {
  return `${new Intl.NumberFormat("en-QA", { maximumFractionDigits: 0 }).format(amount)} QAR`;
}

export function discountPercent(price: number, compareAt: number | null): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

/**
 * Every date in this shop is shown in Qatar time.
 *
 * Without this, dates render in whatever zone the runtime happens to be
 * in: UTC on the server, and the viewer's own zone in the browser. That
 * made the admin show an order placed at 14:47 as 11:47, and it let a
 * server-rendered date disagree with the same date re-rendered on the
 * client.
 *
 * This is a Qatar-only shop — one currency, one country, one delivery
 * network — so there is one correct zone rather than a preference.
 */
export const STORE_TIME_ZONE = "Asia/Qatar";

export function formatDate(iso: string, locale: "en" | "ar" = "en"): string {
  return new Date(iso).toLocaleDateString(locale === "ar" ? "ar-QA" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: STORE_TIME_ZONE,
  });
}

export function formatDateTime(iso: string, locale: "en" | "ar" = "en"): string {
  return new Date(iso).toLocaleString(locale === "ar" ? "ar-QA" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: STORE_TIME_ZONE,
  });
}

/**
 * Qatari mobile numbers are 8 digits and begin 3, 5, 6 or 7.
 * Returns the cleaned number, or null when it isn't valid.
 */
export function normaliseQatarMobile(input: string): string | null {
  const digits = input.replace(/\D/g, "").replace(/^974/, "");
  if (!/^[3567]\d{7}$/.test(digits)) return null;
  return digits;
}

export function prettyPhone(local: string): string {
  const d = local.replace(/\D/g, "");
  if (d.length !== 8) return local;
  return `+974 ${d.slice(0, 4)} ${d.slice(4)}`;
}
