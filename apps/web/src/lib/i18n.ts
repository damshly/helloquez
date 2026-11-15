export type Locale = "en" | "ar";

export const LOCALES: Locale[] = ["en", "ar"];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "helloquez-locale";

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
};

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "ar";
}

export function dirOf(locale: Locale): "ltr" | "rtl" {
  return locale === "ar" ? "rtl" : "ltr";
}

export function htmlLang(locale: Locale): string {
  return locale === "ar" ? "ar" : "en";
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(value);
}

export function formatPercent(ratio: number, locale: Locale): string {
  const percent = Math.round(ratio * 1000) / 10;
  const value = Number.isInteger(percent) ? String(percent) : percent.toFixed(1);
  return locale === "ar" ? `${value}٪` : `${value}%`;
}

export function formatDate(value: string | number, locale: Locale): string {
  const date = typeof value === "number" ? new Date(value) : new Date(value);
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateTime(value: string | number, locale: Locale): string {
  const date = typeof value === "number" ? new Date(value) : new Date(value);
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatRelative(value: string | number, locale: Locale): string {
  const timestamp = typeof value === "number" ? value : new Date(value).getTime();
  const seconds = Math.round((Date.now() - timestamp) / 1000);
  if (seconds < 45) return locale === "ar" ? "الآن" : "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return locale === "ar" ? `قبل ${minutes} دقيقة` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return locale === "ar" ? `قبل ${hours} ساعة` : `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return locale === "ar" ? `قبل ${days} يوم` : `${days} day${days === 1 ? "" : "s"} ago`;
  return formatDate(timestamp, locale);
}

const ARABIC_OPTION_KEYS = ["أ", "ب", "ج", "د", "هـ", "و", "ز", "ح"];

export function optionLabel(index: number, locale: Locale): string {
  if (locale === "ar") return ARABIC_OPTION_KEYS[index] ?? formatNumber(index + 1, locale);
  return String.fromCharCode(65 + index);
}

export function booleanLabel(value: boolean, locale: Locale): string {
  if (locale === "ar") return value ? "ص" : "خ";
  return value ? "T" : "F";
}
