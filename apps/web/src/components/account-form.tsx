"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import type { User } from "@/lib/api-types";
import { useI18n } from "./i18n-provider";

export function AccountForm({ user }: { user: User }) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [displayName, setDisplayName] = useState(user.display_name);
  const [nextLocale, setNextLocale] = useState(user.locale);
  const [timezone, setTimezone] = useState(user.timezone);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await browserFetch("/v1/me", {
        method: "PATCH",
        body: JSON.stringify({ display_name: displayName, locale: nextLocale, timezone }),
      });
      setMessage(t("account.saved"));
      if (nextLocale !== locale) {
        document.cookie = `helloquez-locale=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
      }
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await browserFetch("/v1/auth/logout", { method: "POST" });
      window.location.href = "/";
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={save}>
      {user.is_guest ? <p className="eyebrow">{t("nav.guest")}</p> : <p className="eyebrow">{t("account.email")}: {user.email}</p>}
      <div className="grid-3" style={{ gridTemplateColumns: "1fr 1fr 1fr", marginBlockStart: "0.9rem" }}>
        <div className="field" style={{ margin: 0 }}>
          <label className="label" htmlFor="display-name">{t("account.displayName")}</label>
          <input id="display-name" className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label className="label" htmlFor="locale">{t("account.locale")}</label>
          <select id="locale" className="select" value={nextLocale} onChange={(event) => setNextLocale(event.target.value as "en" | "ar")}>
            <option value="en">English</option>
            <option value="ar">العربية</option>
          </select>
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label className="label" htmlFor="timezone">{t("account.timezone")}</label>
          <input id="timezone" className="input" value={timezone} onChange={(event) => setTimezone(event.target.value)} />
          <p className="help">{t("account.timezoneHint")}</p>
        </div>
      </div>
      {error ? <p className="error-text" role="alert">{error}</p> : null}
      {message ? <p className="success-text" role="status">{message}</p> : null}
      <div className="row" style={{ marginBlockStart: "1rem" }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? t("account.saving") : t("account.save")}</button>
        <button type="button" className="btn btn-secondary" onClick={signOut} disabled={busy}>{t("account.signOut")}</button>
      </div>
    </form>
  );
}
