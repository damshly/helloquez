"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { User } from "@/lib/api-types";
import { useI18n } from "./i18n-provider";
import { ThemeSwitch } from "./theme-switch";
import { LocaleSwitch } from "./locale-switch";
import {
  ChartIcon,
  CloseIcon,
  CompassIcon,
  ImportIcon,
  LibraryIcon,
  MenuIcon,
  PenIcon,
  UserIcon,
} from "./icons";

const NAV = [
  { href: "/dashboard", key: "nav.dashboard", index: "01", Icon: CompassIcon },
  { href: "/library", key: "nav.library", index: "02", Icon: LibraryIcon },
  { href: "/import", key: "nav.import", index: "03", Icon: ImportIcon },
  { href: "/design", key: "nav.design", index: "04", Icon: PenIcon },
  { href: "/stats", key: "nav.stats", index: "05", Icon: ChartIcon },
  { href: "/account", key: "nav.account", index: "06", Icon: UserIcon },
] as const;

function Brand() {
  const { t } = useI18n();
  return (
    <Link href="/dashboard" className="brand">
      <span className="brand-mark">Q</span>
      <span>
        <span className="brand-name">HelloQuez</span>
        <span className="brand-tagline">{t("brand.tagline")}</span>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav className="nav" aria-label="Primary">
      {NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.Icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link${active ? " active" : ""}`}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
          >
            <span className="nav-index">{item.index}</span>
            <Icon className="nav-icon" />
            <span>{t(item.key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function UserChip({ user }: { user: User }) {
  const { t } = useI18n();
  const name = user.is_guest ? t("nav.guest") : user.display_name || user.email || t("nav.member");
  const initial = (user.is_guest ? "G" : name.slice(0, 1)).toUpperCase();
  return (
    <div className="user-chip">
      <span className="user-avatar">{initial}</span>
      <span>
        <span className="user-name">{name}</span>
        <span className="user-kind">{user.is_guest ? t("nav.guest") : t("nav.member")}</span>
      </span>
    </div>
  );
}

function LanguageButton() {
  const { locale, setLocale, t } = useI18n();
  return (
    <button
      type="button"
      className="lang-button"
      onClick={() => setLocale(locale === "en" ? "ar" : "en")}
      aria-label={t("nav.languageLabel")}
    >
      <span>{locale === "en" ? t("nav.language") : "English"}</span>
      <span aria-hidden="true">↔</span>
    </button>
  );
}

export function AppShell({ user, children }: { user: User; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <NavLinks />
        <div className="sidebar-footer">
          <UserChip user={user} />
          <div className="row" style={{ justifyContent: "space-between" }}>
            <LanguageButton />
            <ThemeSwitch />
          </div>
        </div>
      </aside>

      <header className="mobile-bar">
        <Brand />
        <div className="row">
          <LocaleSwitch compact />
          <ThemeSwitch compact />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setOpen(true)}
            aria-label={t("nav.open")}
            aria-expanded={open}
          >
            <MenuIcon />
          </button>
        </div>
      </header>

      {open ? (
        <div className="mobile-drawer" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={t("nav.close")}
            onClick={() => setOpen(false)}
            style={{ position: "absolute", inset: 0, background: "transparent", border: 0 }}
          />
          <div className="mobile-panel">
            <div className="spread">
              <Brand />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setOpen(false)}
                aria-label={t("nav.close")}
              >
                <CloseIcon />
              </button>
            </div>
            <div className="divider" />
            <NavLinks onNavigate={() => setOpen(false)} />
            <div className="sidebar-footer">
              <UserChip user={user} />
            </div>
          </div>
        </div>
      ) : null}

      <main className="main">
        <div className="main-inner">{children}</div>
      </main>
    </div>
  );
}
