"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { ApiError, browserFetch, errorMessage } from "@/lib/api-client";
import type { ImportIssue, ImportResult } from "@/lib/api-types";
import { booleanLabel, formatNumber, optionLabel } from "@/lib/i18n";
import { useI18n } from "./i18n-provider";
import { CheckIcon, CloseIcon, ImportIcon, SparkIcon, TrashIcon } from "./icons";

export interface DraftOption {
  id: string;
  text: string;
}

export interface DraftQuestion {
  id: string;
  type: "multiple_choice" | "true_false";
  prompt: string;
  explanation: string;
  options: DraftOption[];
  correctOptionId: string;
  correctAnswer: boolean;
}

export interface DraftQuiz {
  title: string;
  description: string;
  questions: DraftQuestion[];
}

interface Props {
  mode: "new" | "edit";
  quizId?: string;
  initial?: DraftQuiz;
}

function newQuestion(id = "q-1"): DraftQuestion {
  return {
    id,
    type: "multiple_choice",
    prompt: "",
    explanation: "",
    options: [
      { id: "a", text: "" },
      { id: "b", text: "" },
    ],
    correctOptionId: "a",
    correctAnswer: true,
  };
}

function toDocument(draft: DraftQuiz): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      title: draft.title,
      description: draft.description,
      questions: draft.questions.map((question) => ({
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        ...(question.explanation.trim() ? { explanation: question.explanation.trim() } : {}),
        ...(question.type === "multiple_choice"
          ? {
              options: question.options.map((option) => ({ id: option.id, text: option.text })),
              correctOptionId: question.correctOptionId,
            }
          : { correctAnswer: question.correctAnswer }),
      })),
    },
    null,
    2,
  );
}

function nextOptionID(options: DraftOption[]): string {
  const used = new Set(options.map((option) => option.id));
  for (let index = 0; index < 26; index++) {
    const candidate = String.fromCharCode(97 + index);
    if (!used.has(candidate)) return candidate;
  }
  return `o-${Math.random().toString(36).slice(2, 8)}`;
}

export function QuizDesigner({ mode, quizId, initial }: Props) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const [draft, setDraft] = useState<DraftQuiz>(
    initial ?? { title: "", description: "", questions: [newQuestion("q-1")] },
  );
  const nextQuestionID = useRef((initial?.questions.length ?? 1) + 1);
  const [selected, setSelected] = useState(0);
  const [issues, setIssues] = useState<ImportIssue[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const documentText = useMemo(() => toDocument(draft), [draft]);
  const question = draft.questions[selected];

  function updateDraft(patch: Partial<DraftQuiz>) {
    setDraft((current) => ({ ...current, ...patch }));
    setIssues(null);
    setMessage(null);
  }

  function updateQuestion(index: number, patch: Partial<DraftQuestion>) {
    setDraft((current) => {
      const questions = [...current.questions];
      const existing = questions[index];
      if (!existing) return current;
      questions[index] = { ...existing, ...patch };
      return { ...current, questions };
    });
    setIssues(null);
    setMessage(null);
  }

  function addQuestion() {
    const question = newQuestion(`q-${nextQuestionID.current}`);
    nextQuestionID.current += 1;
    setDraft((current) => ({ ...current, questions: [...current.questions, question] }));
    setSelected(draft.questions.length);
  }

  function removeQuestion(index: number) {
    setDraft((current) => ({
      ...current,
      questions: current.questions.filter((_, position) => position !== index),
    }));
    setSelected(Math.max(0, Math.min(selected, draft.questions.length - 2)));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= draft.questions.length) return;
    setDraft((current) => {
      const questions = [...current.questions];
      const item = questions[index];
      if (!item) return current;
      questions.splice(index, 1);
      questions.splice(target, 0, item);
      return { ...current, questions };
    });
    setSelected(target);
  }

  function changeType(type: DraftQuestion["type"]) {
    if (!question) return;
    updateQuestion(selected, {
      type,
      options: type === "multiple_choice" ? (question.options.length ? question.options : [{ id: "a", text: "" }, { id: "b", text: "" }]) : [],
      correctOptionId: type === "multiple_choice" ? (question.correctOptionId || "a") : "",
    });
  }

  function addOption() {
    if (!question || question.options.length >= 8) return;
    const option = { id: nextOptionID(question.options), text: "" };
    updateQuestion(selected, {
      options: [...question.options, option],
      correctOptionId: question.correctOptionId || option.id,
    });
  }

  function removeOption(optionIndex: number) {
    if (!question || question.options.length <= 2) return;
    const options = question.options.filter((_, index) => index !== optionIndex);
    updateQuestion(selected, {
      options,
      correctOptionId: options.some((option) => option.id === question.correctOptionId)
        ? question.correctOptionId
        : (options[0]?.id ?? ""),
    });
  }

  async function save() {
    setBusy(true);
    setIssues(null);
    setMessage(null);
    try {
      const endpoint = mode === "edit" && quizId ? `/v1/quizzes/${quizId}` : "/v1/quizzes/design";
      const result = await browserFetch<ImportResult>(endpoint, {
        method: mode === "edit" ? "PUT" : "POST",
        body: JSON.stringify({ document: documentText }),
      });
      setMessage(t("design.saved"));
      router.push(`/library/${result.quiz_id}`);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.issues?.length) {
        setIssues(err.issues);
      } else {
        setMessage(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  function exportJSON() {
    const blob = new Blob([documentText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "helloquez-quiz.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="designer">
      <aside className="designer-side">
        <div className="spread">
          <p className="eyebrow">{t("design.new")}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={addQuestion}>
            <SparkIcon /> {t("design.addQuestion")}
          </button>
        </div>
        <ol className="question-nav">
          {draft.questions.map((item, index) => (
            <li key={`${item.id}-${index}`}>
              <button type="button" className={index === selected ? "active" : ""} aria-pressed={index === selected} onClick={() => setSelected(index)}>
                <span className="q-index">{formatNumber(index + 1, locale)}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.prompt || t("design.prompt")}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <section>
        <div className="panel">
          <div className="grid-3 designer-meta-grid">
            <div className="field">
              <label className="label" htmlFor="quiz-title">{t("design.quizTitle")}</label>
              <input
                id="quiz-title"
                className="input"
                value={draft.title}
                onChange={(event) => updateDraft({ title: event.target.value })}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="quiz-description">{t("design.quizDescription")}</label>
              <input
                id="quiz-description"
                className="input"
                value={draft.description}
                onChange={(event) => updateDraft({ description: event.target.value })}
              />
            </div>
          </div>
        </div>

        {question ? (
          <div className="question-editor" style={{ marginBlockStart: "1rem" }}>
            <div className="question-editor-head">
              <p className="eyebrow">{t("design.question", { n: formatNumber(selected + 1, locale) })}</p>
              <div className="row">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveQuestion(selected, -1)} disabled={selected === 0}>
                  {t("design.moveUp")}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => moveQuestion(selected, 1)} disabled={selected === draft.questions.length - 1}>
                  {t("design.moveDown")}
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => removeQuestion(selected)} disabled={draft.questions.length <= 1}>
                  <TrashIcon /> {t("design.removeQuestion")}
                </button>
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="question-type">{t("design.questionType")}</label>
              <select id="question-type" className="select" value={question.type} onChange={(event) => changeType(event.target.value as DraftQuestion["type"])}>
                <option value="multiple_choice">{t("design.multipleChoice")}</option>
                <option value="true_false">{t("design.trueFalse")}</option>
              </select>
            </div>

            <div className="field">
              <label className="label" htmlFor="question-prompt">{t("design.prompt")}</label>
              <textarea
                id="question-prompt"
                className="textarea"
                style={{ minHeight: "5rem", fontFamily: "inherit", fontSize: "0.92rem" }}
                rows={3}
                value={question.prompt}
                onChange={(event) => updateQuestion(selected, { prompt: event.target.value })}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="question-explanation">{t("design.explanation")}</label>
              <textarea
                id="question-explanation"
                className="textarea"
                style={{ minHeight: "4rem", fontFamily: "inherit", fontSize: "0.92rem" }}
                rows={2}
                value={question.explanation}
                onChange={(event) => updateQuestion(selected, { explanation: event.target.value })}
              />
            </div>

            {question.type === "multiple_choice" ? (
              <div className="field">
                <span className="label">{t("design.options")}</span>
                {question.options.map((option, index) => (
                  <div className="option-row" key={option.id}>
                    <span className="option-key">{optionLabel(index, locale)}</span>
                    <input
                      className="input"
                      value={option.text}
                      onChange={(event) => {
                        const options = [...question.options];
                        const existing = options[index];
                        if (!existing) return;
                        options[index] = { ...existing, text: event.target.value };
                        updateQuestion(selected, { options });
                      }}
                      aria-label={`${t("design.options")} ${index + 1}`}
                    />
                    <label className="option-correct">
                      <input
                        type="radio"
                        name={`correct-${question.id}`}
                        checked={question.correctOptionId === option.id}
                        onChange={() => updateQuestion(selected, { correctOptionId: option.id })}
                      />
                      {t("design.correct")}
                    </label>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeOption(index)} disabled={question.options.length <= 2} aria-label={t("design.removeOption")}>
                      <CloseIcon />
                    </button>
                  </div>
                ))}
                <button type="button" className="btn btn-secondary btn-sm" onClick={addOption} disabled={question.options.length >= 8}>
                  + {t("design.addOption")}
                </button>
              </div>
            ) : (
              <div className="field">
                <span className="label">{t("design.correct")}</span>
                <div className="row">
                  {[true, false].map((value) => (
                    <label className="option" key={String(value)} style={{ flex: 1 }}>
                      <input
                        type="radio"
                        name={`correct-${question.id}`}
                        checked={question.correctAnswer === value}
                        onChange={() => updateQuestion(selected, { correctAnswer: value })}
                      />
                      <span className="option-key">{booleanLabel(value, locale)}</span>
                      <span className="option-text">{value ? t("design.true") : t("design.false")}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {issues && issues.length > 0 ? (
              <div className="issue-list" role="alert">
                <p className="small muted">{t("design.validationErrors")}</p>
                {issues.slice(0, 7).map((issue, index) => (
                  <div className="issue" key={`${issue.path}-${index}`}>
                    <code className="issue-path">{issue.path}</code>
                    <span className="issue-message">{issue.message}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {message ? <p className="success-text">{message}</p> : null}

            <div className="row" style={{ marginBlockStart: "1rem" }}>
              <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
                <CheckIcon /> {busy ? t("design.saving") : t("design.save")}
              </button>
              <button type="button" className="btn btn-secondary" onClick={exportJSON}>
                <ImportIcon /> {t("design.export")}
              </button>
            </div>
          </div>
        ) : (
          <div className="empty" style={{ marginBlockStart: "1rem" }}>
            <p className="eyebrow">{t("design.noQuestions")}</p>
            <button type="button" className="btn btn-primary" onClick={addQuestion}>
              <SparkIcon /> {t("design.addQuestion")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
