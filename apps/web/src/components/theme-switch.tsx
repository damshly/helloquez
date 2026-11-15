"use client";

import { useEffect, useState } from "react";
import { useI18n } from "./i18n-provider";

type Theme = "light" | "system" | "dark";

const ORDER: Theme[] = ["light", "system", "dark"];

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const [theme, setTheme] = useState<Theme>("system");

  function label(value: Theme) {
    if (value === "light") return t("theme.light");
    if (value === "dark") return t("theme.dark");
    return t("theme.auto");
  }

  useEffect(() => {
    const stored = localStorage.getItem("helloquez-theme");
    if (stored === "light" || stored === "dark" || stored === "system") {
      setTheme(stored);
    }
  }, []);

  function apply(next: Theme) {
    setTheme(next);
    localStorage.setItem("helloquez-theme", next);
    const dark =
      next === "dark" ||
      (next === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("light", next === "light");
  }

  return (
    <button
      type="button"
      className={compact ? "btn btn-secondary btn-sm" : "lang-button"}
      onClick={() => apply(ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length] as Theme)}
      aria-label={t("theme.label")}
      title={label(theme)}
      style={compact ? undefined : { width: "auto" }}
    >
      <span aria-hidden="true">{theme === "light" ? "☀" : theme === "dark" ? "☾" : "◐"}</span>
      <span>{label(theme)}</span>
    </button>
  );
}
