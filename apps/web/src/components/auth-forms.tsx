"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import { useI18n } from "./i18n-provider";
import { GuestButton } from "./guest-button";

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="error-text" role="alert">{message}</p>;
}

export function SignInForm() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await browserFetch("/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <p className="eyebrow">{t("landing.eyebrow")}</p>
      <h1 className="display">{t("auth.signin.title")}</h1>
      <p className="lede">{t("auth.signin.description")}</p>
      <form onSubmit={submit}>
        <div className="field">
          <label className="label" htmlFor="email">{t("auth.email")}</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">{t("auth.password")}</label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <FormError message={error} />
        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
          {busy ? t("auth.working") : t("auth.signinSubmit")}
        </button>
      </form>
      <div className="auth-switch">
        <span>{t("auth.noAccount")}</span>
        <Link href="/sign-up">{t("auth.createAccount")}</Link>
      </div>
      <div className="divider" />
      <GuestButton />
    </>
  );
}

export function SignUpForm({ isGuest }: { isGuest: boolean }) {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await browserFetch("/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
          display_name: displayName,
          locale: document.documentElement.lang === "ar" ? "ar" : "en",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <p className="eyebrow">{t("auth.signup.title")}</p>
      <h1 className="display">{t("auth.signup.title")}</h1>
      <p className="lede">{t("auth.signup.description")}</p>
      {isGuest ? <p className="auth-upgrade">{t("auth.upgradeNote")}</p> : null}
      <form onSubmit={submit}>
        <div className="field">
          <label className="label" htmlFor="display-name">{t("auth.displayName")}</label>
          <input
            id="display-name"
            className="input"
            type="text"
            autoComplete="name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="email">{t("auth.email")}</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="email">{t("auth.email")}</label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">{t("auth.password")}</label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <p className="help">{t("auth.passwordHint")}</p>
        </div>
        <FormError message={error} />
        <button className="btn btn-primary btn-block btn-lg" type="submit" disabled={busy}>
          {busy ? t("auth.working") : t("auth.signupSubmit")}
        </button>
      </form>
      <div className="auth-switch">
        <span>{t("auth.haveAccount")}</span>
        <Link href="/sign-in">{t("auth.signInLink")}</Link>
      </div>
    </>
  );
}
