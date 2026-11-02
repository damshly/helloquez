"use client";

import { useI18n } from "./i18n-provider";

export function LocaleSwitch({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <button
      type="button"
      className={compact ? "btn btn-secondary btn-sm" : "lang-button"}
      onClick={() => setLocale(locale === "en" ? "ar" : "en")}
      aria-label={t("nav.languageLabel")}
      style={compact ? undefined : { width: "auto" }}
    >
      {locale === "en" ? t("nav.language") : "English"}
    </button>
  );
}
