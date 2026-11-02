"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import { useI18n } from "./i18n-provider";
import { TrashIcon } from "./icons";

export function DeleteQuizButton({
  quizId,
  quizTitle,
  attempts,
}: {
  quizId: string;
  quizTitle: string;
  attempts: number;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    const message =
      attempts > 0
        ? t("library.deleteBodyAttempts").replace("{count}", String(attempts))
        : t("library.deleteBody");
    if (!window.confirm(`${t("library.deleteTitle").replace("{title}", quizTitle)}\n\n${message}`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await browserFetch(`/v1/quizzes/${quizId}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <span>
      <button type="button" className="btn btn-danger btn-sm" onClick={remove} disabled={busy}>
        <TrashIcon /> {t("library.delete")}
      </button>
      {error ? <span className="error-text">{error}</span> : null}
    </span>
  );
}
