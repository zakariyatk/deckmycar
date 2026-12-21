import { cookies } from "next/headers";
import { dictionary, type Locale } from "./i18n/dictionary";

/**
 * Resolves the request's locale from the cookie set by the language toggle.
 * Server components call this to render copy in the right language, and the
 * root layout uses it for <html lang> and <html dir>.
 */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return store.get("dmc_locale")?.value === "ar" ? "ar" : "en";
}

export async function getDict() {
  const locale = await getLocale();
  return { locale, dict: dictionary[locale] };
}
