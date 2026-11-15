import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./i18n";

export async function getLocale(): Promise<Locale> {
  try {
    const store = await cookies();
    const value = store.get(LOCALE_COOKIE)?.value;
    if (isLocale(value)) return value;

    const accept = (await headers()).get("accept-language")?.toLowerCase() ?? "";
    return accept.split(",").some((part) => part.trim().startsWith("ar")) ? "ar" : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}
