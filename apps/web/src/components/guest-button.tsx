"use client";

import { useState } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import { useI18n } from "./i18n-provider";

export function GuestButton() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      await browserFetch("/v1/auth/guest", { method: "POST" });
      window.location.href = "/dashboard";
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={busy}>
        {busy ? t("auth.working") : t("landing.guest")}
      </button>
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
