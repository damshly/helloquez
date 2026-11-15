"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useI18n } from "@/components/i18n-provider";
import { AlertIcon } from "@/components/icons";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="status-page">
      <span className="empty-mascot"><AlertIcon /></span>
      <p className="eyebrow">{t("common.error")}</p>
      <h1>{t("common.errorBody")}</h1>
      <p>{t("common.errorHelp")}</p>
      <div className="row center-row">
        <button type="button" className="btn btn-primary" onClick={reset}>{t("common.retry")}</button>
        <Link href="/" className="btn btn-secondary">{t("common.home")}</Link>
      </div>
    </div>
  );
}
