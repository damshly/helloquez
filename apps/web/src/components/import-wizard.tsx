"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import type { ImportIssue, ImportResult, ImportSummary } from "@/lib/api-types";
import { useI18n } from "./i18n-provider";
import { AlertIcon, CheckIcon, ImportIcon } from "./icons";

type Mode = "paste" | "file";

export function ImportWizard() {
  const router = useRouter();
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("paste");
  const [document, setDocument] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [issues, setIssues] = useState<ImportIssue[] | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function resetFeedback() {
    setSummary(null);
    setIssues(null);
    setResult(null);
    setError(null);
  }

  async function handleFile(file: File) {
    resetFeedback();
    if (file.size > 512 * 1024) {
      setError(t("import.fileTooLarge"));
      return;
    }
    try {
      const text = await file.text();
      setDocument(text);
      setFileName(file.name);
      setMode("paste");
    } catch {
      setError(t("import.fileReadError"));
    }
  }

  async function validate() {
    resetFeedback();
    setBusy(true);
    try {
      const response = await browserFetch<{ ok: true; summary: ImportSummary }>("/v1/quizzes/validate", {
        method: "POST",
        body: JSON.stringify({ document }),
      });
      setSummary(response.summary);
    } catch (err) {
      if (err && typeof err === "object" && "issues" in err) {
        const apiError = err as { issues?: ImportIssue[]; message: string };
        setIssues(apiError.issues ?? []);
        setError(apiError.issues?.length ? null : apiError.message);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function runImport(mode: "create" | "copy") {
    resetFeedback();
    setBusy(true);
    try {
      const response = await browserFetch<ImportResult>("/v1/quizzes", {
        method: "POST",
        body: JSON.stringify({ document, mode }),
      });
      setResult(response);
      if (response.status === "imported" || response.status === "updated") {
        router.push(`/library/${response.quiz_id}`);
        router.refresh();
      }
    } catch (err) {
      if (err && typeof err === "object" && "issues" in err) {
        const apiError = err as { issues?: ImportIssue[]; message: string };
        setIssues(apiError.issues ?? []);
        setError(apiError.issues?.length ? null : apiError.message);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="import-grid">
      <section>
        <div className="tabs" role="tablist" aria-label={t("import.title")}>
          <button type="button" role="tab" aria-selected={mode === "paste"} className={`tab${mode === "paste" ? " active" : ""}`} onClick={() => setMode("paste")}>
            {t("import.paste")}
          </button>
          <button type="button" role="tab" aria-selected={mode === "file"} className={`tab${mode === "file" ? " active" : ""}`} onClick={() => setMode("file")}>
            {t("import.upload")}
          </button>
        </div>

        {mode === "file" ? (
          <div className="panel">
            <label className="label" htmlFor="quiz-file">{t("import.upload")}</label>
            <input
              ref={fileRef}
              id="quiz-file"
              className="input"
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
            <p className="help">JSON · max 512 KB</p>
            {fileName ? <p className="success-text">{fileName}</p> : null}
            <button
              type="button"
              className="btn btn-secondary"
              style={{ marginBlockStart: "0.8rem" }}
              onClick={() => setMode("paste")}
            >
              {t("import.paste")}
            </button>
          </div>
        ) : (
          <>
            <label className="label" htmlFor="quiz-document">{t("import.document")}</label>
            <textarea
              id="quiz-document"
              className="textarea"
              rows={20}
              spellCheck={false}
              value={document}
              onChange={(event) => {
                setDocument(event.target.value);
                resetFeedback();
              }}
              placeholder={'{\n  "schemaVersion": 1,\n  "title": "My quiz",\n  "questions": [ ... ]\n}'}
            />
            <div className="row" style={{ marginBlockStart: "0.7rem" }}>
              <button type="button" className="btn btn-secondary" onClick={validate} disabled={busy || !document.trim()}>
                <CheckIcon /> {t("import.check")}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => runImport("create")} disabled={busy || !document.trim()}>
                <ImportIcon /> {busy ? t("import.importing") : t("import.import")}
              </button>
            </div>
          </>
        )}

        {error ? (
          <p className="error-text" role="alert" style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            <AlertIcon /> {error}
          </p>
        ) : null}

        {issues && issues.length > 0 ? (
          <div className="issue-list" role="alert">
            <p className="small muted">{t("import.issueCount").replace("{count}", String(issues.length))}</p>
            {issues.map((issue, index) => (
              <div className="issue" key={`${issue.path}-${issue.code}-${index}`}>
                <code className="issue-path">{issue.path}</code>
                <span className="issue-message">{issue.message}</span>
                {issue.hint ? <span className="issue-hint">{issue.hint}</span> : null}
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <aside>
        {summary ? (
          <div className="preview">
            <p className="eyebrow">{t("import.valid")}</p>
            <h2 className="preview-title">{t("import.summary")}</h2>
            <div className="preview-stats">
              <span>{t("import.questions")}: {summary.question_count}</span>
              <span>{t("import.multipleChoice")}: {summary.multiple_choice_count}</span>
              <span>{t("import.trueFalse")}: {summary.true_false_count}</span>
              <span>{t("import.options")}: {summary.option_count}</span>
              <span>{t("import.explanations")}: {summary.questions_with_explanations}</span>
            </div>
            <button type="button" className="btn btn-primary btn-block" onClick={() => runImport("create")} disabled={busy}>
              <ImportIcon /> {busy ? t("import.importing") : t("import.import")}
            </button>
          </div>
        ) : (
          <div className="panel">
            <p className="eyebrow">{t("import.title")}</p>
            <p className="small muted" style={{ marginBlockStart: "0.6rem" }}>{t("import.description")}</p>
          </div>
        )}

        {result?.status === "duplicate" ? (
          <div className="panel" style={{ marginBlockStart: "1rem", borderColor: "var(--warm)" }}>
            <p className="eyebrow" style={{ color: "var(--warm)" }}>{t("import.duplicate")}</p>
            <p className="small" style={{ marginBlock: "0.6rem" }}>
              {t("import.duplicateBody").replace("{title}", result.existing_title ?? "Quiz")}
            </p>
            <div className="row">
              {result.existing_quiz_id ? (
                <Link href={`/library/${result.existing_quiz_id}`} className="btn btn-secondary btn-sm">
                  {t("import.openExisting")}
                </Link>
              ) : null}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => runImport("copy")} disabled={busy}>
                {t("import.copy")}
              </button>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
