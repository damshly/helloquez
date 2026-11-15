"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@/lib/api-types";
import { formatNumber } from "@/lib/i18n";
import { useI18n } from "./i18n-provider";
import { ThemeSwitch } from "./theme-switch";
import { LocaleSwitch } from "./locale-switch";
import { BrandMark } from "./brand-mark";
import {
  ChartIcon,
  CloseIcon,
  FlameIcon,
  ImportIcon,
  LibraryIcon,
  PenIcon,
  SparkIcon,
  UserIcon,
  CompassIcon,
} from "./icons";

const NAV = [
  { href: "/dashboard", key: "nav.dashboard", Icon: CompassIcon },
  { href: "/library", key: "nav.library", Icon: LibraryIcon },
  { href: "/stats", key: "nav.stats", Icon: ChartIcon },
  { href: "/import", key: "nav.import", Icon: ImportIcon },
  { href: "/design", key: "nav.design", Icon: PenIcon },
] as const;

const TABS = [
  { href: "/dashboard", key: "nav.home", Icon: CompassIcon },
  { href: "/library", key: "nav.library", Icon: LibraryIcon },
  { href: "/stats", key: "nav.stats", Icon: ChartIcon },
  { href: "/account", key: "nav.account", Icon: UserIcon },
] as const;

function avatarLetter(user: User, guest: string) {
  const name = user.is_guest ? guest : user.display_name || user.email || "U";
  return name.slice(0, 1).toUpperCase();
}

export function AppShell({
  user,
  progress,
  children,
}: {
  user: User;
  progress: { xp: number; streak: number };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [createOpen, setCreateOpen] = useState(false);
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const { t, locale } = useI18n();
  const isFocus = pathname.startsWith("/play/");

  useEffect(() => {
    setCreateOpen(false);
  }, [pathname]);

  useEffect(() => {
    const dialog = createDialogRef.current;
    if (!dialog) return;
    if (createOpen && !dialog.open) dialog.showModal();
    if (!createOpen && dialog.open) dialog.close();
  }, [createOpen]);

  if (isFocus) {
    return <main className="focus-main">{children}</main>;
  }

  const current =
    NAV.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ??
    (pathname.startsWith("/account")
      ? { key: "nav.account" as const }
      : pathname.startsWith("/results")
        ? { key: "nav.results" as const }
        : null);
  const name = user.is_guest ? t("nav.guest") : user.display_name || user.email || t("nav.member");

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        {t("common.skip")}
      </a>

      <aside className="rail" aria-label={t("nav.open")}>
        <Link href="/dashboard" className="rail-logo" aria-label="HelloQuez">
          <span className="rail-logo-mark">
            <BrandMark size={25} />
          </span>
          <span className="rail-logo-name">HelloQuez</span>
        </Link>

        <nav className="rail-nav" aria-label={t("nav.open")}>
          <p className="rail-group-label">{t("shell.learn")}</p>
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.Icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rail-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon />
                <span>{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>

        <button type="button" className="rail-create" onClick={() => setCreateOpen(true)} aria-expanded={createOpen}>
          <span className="rail-create-plus" aria-hidden="true">+</span>
          <span>{t("shell.create")}</span>
        </button>

        <div className="rail-bottom">
          <div className="rail-goal">
            <span className="rail-goal-icon"><FlameIcon /></span>
            <div>
              <strong>{formatNumber(progress.streak, locale)}</strong>
              <span>{t("shell.streak")}</span>
            </div>
            <span className="rail-goal-xp">{formatNumber(progress.xp, locale)} XP</span>
          </div>
          <Link href="/account" className="rail-user">
            <span className="user-avatar">{avatarLetter(user, t("nav.guest"))}</span>
            <span className="rail-user-text">
              <strong>{name}</strong>
              <small>{user.is_guest ? t("nav.guestKind") : t("nav.member")}</small>
            </span>
          </Link>
        </div>
      </aside>

      <header className="topbar">
        <div className="topbar-mobile-brand">
          <span className="topbar-mobile-mark"><BrandMark size={21} /></span>
          <span>HelloQuez</span>
        </div>
        <span className="topbar-section">{current ? t(current.key) : "HelloQuez"}</span>
        <div className="topbar-stats">
          <span className="stat-pill stat-pill-streak" title={t("stats.streak")}>
            <FlameIcon />
            <strong>{formatNumber(progress.streak, locale)}</strong>
            <span>{t("shell.streak")}</span>
          </span>
          <span className="stat-pill stat-pill-xp" title={t("stats.totalXp")}>
            <SparkIcon />
            <strong>{formatNumber(progress.xp, locale)}</strong>
            <span>{t("common.xp")}</span>
          </span>
        </div>
        <div className="topbar-tools">
          <LocaleSwitch compact />
          <ThemeSwitch compact />
          <Link href="/account" className="topbar-profile" aria-label={t("nav.account")}>
            <span className="user-avatar">{avatarLetter(user, t("nav.guest"))}</span>
          </Link>
        </div>
      </header>

      <main className="main" id="main">
        <div className="main-inner" key={pathname}>
          {children}
        </div>
      </main>

      <nav className="bottom-tabs" aria-label={t("nav.open")}>
        {TABS.slice(0, 2).map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.Icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`bottom-tab${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
              aria-label={t(item.key)}
            >
              <Icon />
              <span>{t(item.key)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className="tab-fab"
          onClick={() => setCreateOpen(true)}
          aria-label={t("shell.create")}
          aria-expanded={createOpen}
        >
          +
        </button>
        {TABS.slice(2).map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.Icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`bottom-tab${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
              aria-label={t(item.key)}
            >
              <Icon />
              <span>{t(item.key)}</span>
            </Link>
          );
        })}
      </nav>

      <dialog
        ref={createDialogRef}
        className="create-sheet"
        aria-labelledby="create-title"
        onClose={() => setCreateOpen(false)}
        onClick={(event) => {
          if (event.target === createDialogRef.current) setCreateOpen(false);
        }}
      >
        <div className="create-panel">
          <div className="create-head">
            <div>
              <p className="eyebrow">{t("shell.create")}</p>
              <h2 id="create-title">{t("shell.createTitle")}</h2>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm icon-button"
              onClick={() => setCreateOpen(false)}
              aria-label={t("nav.close")}
            >
              <CloseIcon />
            </button>
          </div>
          <Link href="/import" className="create-option">
            <span className="create-option-icon"><ImportIcon /></span>
            <span>
              <strong>{t("shell.importQuiz")}</strong>
              <small>{t("shell.importHint")}</small>
            </span>
          </Link>
          <Link href="/design" className="create-option">
            <span className="create-option-icon"><PenIcon /></span>
            <span>
              <strong>{t("shell.designQuiz")}</strong>
              <small>{t("shell.designHint")}</small>
            </span>
          </Link>
        </div>
      </dialog>
    </div>
  );
}
