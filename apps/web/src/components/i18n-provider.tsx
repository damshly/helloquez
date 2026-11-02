"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  LOCALE_COOKIE,
  dirOf,
  type Locale,
} from "@/lib/i18n";
import { getDictionary, translate, type Dictionary, type MessageKey } from "@/lib/dictionary";

interface I18nContextValue {
  locale: Locale;
  dir: "ltr" | "rtl";
  dictionary: Dictionary;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const value = useMemo<I18nContextValue>(() => {
    const dictionary = getDictionary(locale);
    return {
      locale,
      dir: dirOf(locale),
      dictionary,
      t: (key, vars) => translate(dictionary, key, vars),
      setLocale: (next) => {
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
        window.location.reload();
      },
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return value;
}
