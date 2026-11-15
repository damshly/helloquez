"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserFetch, errorMessage } from "@/lib/api-client";
import { isolateLtr } from "@/lib/bidi";
import { useI18n } from "./i18n-provider";
import { AlertIcon, TrashIcon } from "./icons";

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
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await browserFetch(`/v1/quizzes/${quizId}`, { method: "DELETE" });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const message =
    attempts > 0
      ? t("library.deleteBodyAttempts").replace("{count}", String(attempts))
      : t("library.deleteBody");

  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm danger-quiet" onClick={() => setOpen(true)}>
        <TrashIcon /> {t("library.delete")}
      </button>
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpen(false);
        }}
      >
        <div className="confirm-dialog-inner">
          <span className="confirm-icon"><AlertIcon /></span>
          <h2 id={titleId} dir="auto">{isolateLtr(t("library.deleteTitle").replace("{title}", quizTitle))}</h2>
          <p id={descId}>{message}</p>
          {error ? <p className="error-text" role="alert">{error}</p> : null}
          <div className="confirm-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={busy} autoFocus>
              {t("library.cancel")}
            </button>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
              <TrashIcon /> {busy ? t("auth.working") : t("library.deleteConfirm")}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
