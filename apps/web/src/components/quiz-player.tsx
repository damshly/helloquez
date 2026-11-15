"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import type { AttemptState, AttemptView, Feedback, PlayerQuestion } from "@/lib/api-types";
import { booleanLabel, formatNumber, optionLabel } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { useI18n } from "./i18n-provider";
import { BrandMark } from "./brand-mark";
import { ArrowIcon, CheckIcon, CloseIcon, SparkIcon } from "./icons";

interface Props {
  state: AttemptState;
}

export function QuizPlayer({ state }: Props) {
  const router = useRouter();
  const { t, locale } = useI18n();
  const questions = state.questions;
  const initialAnswers = new Map(state.answers.map((answer) => [answer.question_id, answer]));
  const firstUnanswered = questions.findIndex((question) => !initialAnswers.has(question.id));
  const [index, setIndex] = useState(firstUnanswered === -1 ? Math.max(0, questions.length - 1) : firstUnanswered);
  const [answers, setAnswers] = useState<Map<string, Feedback>>(initialAnswers);
  const [selection, setSelection] = useState<string | boolean | null>(() => {
    const answer = initialAnswers.get(questions[firstUnanswered === -1 ? Math.max(0, questions.length - 1) : firstUnanswered]?.id ?? "");
    if (!answer) return null;
    return answer.selected_option_id ?? answer.selected_answer ?? null;
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const question = questions[index];
  const feedback = question ? answers.get(question.id) : undefined;
  const isLast = index === questions.length - 1;
  const correctCount = [...answers.values()].filter((answer) => answer.is_correct).length;

  if (!question) {
    return <p className="panel">{t("common.noData")}</p>;
  }

  async function submit() {
    if (!question || selection === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const body =
        question.type === "multiple_choice"
          ? { option_id: selection }
          : { answer: selection };
      const response = await browserFetch<{ feedback: Feedback }>(
        `/v1/attempts/${state.attempt.id}/answers/${question.id}`,
        { method: "PUT", body: JSON.stringify(body) },
      );
      const next = new Map(answers);
      next.set(question.id, response.feedback);
      setAnswers(next);
      setSelection(response.feedback.selected_option_id ?? response.feedback.selected_answer ?? null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function next() {
    if (!isLast) {
      const nextIndex = index + 1;
      const nextQuestion = questions[nextIndex];
      const existing = nextQuestion ? answers.get(nextQuestion.id) : undefined;
      setIndex(nextIndex);
      setSelection(existing ? (existing.selected_option_id ?? existing.selected_answer ?? null) : null);
      setError(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await browserFetch<{ attempt: AttemptView }>(
        `/v1/attempts/${state.attempt.id}/complete`,
        { method: "POST" },
      );
      router.push(`/results/${response.attempt.id}`);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function quit() {
    setBusy(true);
    try {
      await browserFetch(`/v1/attempts/${state.attempt.id}/abandon`, { method: "POST" });
      router.push("/library");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const answered = answers.size;
  const progress = Math.round((answered / questions.length) * 100);

  return (
    <div className="player">
      <header className="player-top">
        <div className="player-brand">
          <span className="player-brand-mark"><BrandMark size={24} /></span>
          <span>HelloQuez</span>
        </div>
        <div className="player-progress-area">
          <div className="player-progress-meta">
            <strong dir="auto">{isolateLtr(state.quiz_title)}</strong>
            <span>{t("play.questionOf").replace("{current}", formatNumber(index + 1, locale)).replace("{total}", formatNumber(questions.length, locale))}</span>
          </div>
          <div
            className="player-progress"
            role="progressbar"
            aria-label={t("play.questionOf").replace("{current}", String(index + 1)).replace("{total}", String(questions.length))}
            aria-valuenow={answered}
            aria-valuemin={0}
            aria-valuemax={questions.length}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
        </div>
        <button type="button" className="player-quit" onClick={quit} disabled={busy}>
          <CloseIcon />
          <span>{t("play.quit")}</span>
        </button>
      </header>

      <div className="player-stage">
        <div className="player-status-row">
          <span className="badge accent">
            {question.type === "multiple_choice" ? t("play.chooseOne") : t("play.trueOrFalse")}
          </span>
          <span className="player-score">
            <SparkIcon />
            {t("play.correctCount").replace("{correct}", formatNumber(correctCount, locale)).replace("{total}", formatNumber(questions.length, locale))}
          </span>
        </div>

        <div className="question-card">
          <h1 className="question-prompt" dir="auto">{isolateLtr(question.prompt)}</h1>

          {question.type === "multiple_choice" ? (
            <div className="option-list" role="radiogroup" aria-label={t("play.chooseOne")}>
              {question.options.map((option, optionIndex) => {
                const isSelected = selection === option.id;
                const isCorrectOption = feedback?.correct_option_id === option.id;
                const isWrong = Boolean(feedback && isSelected && !feedback.is_correct);
                const className = [
                  "option",
                  isSelected ? "selected" : "",
                  feedback && isCorrectOption ? "correct" : "",
                  isWrong ? "wrong" : "",
                ].filter(Boolean).join(" ");
                return (
                  <label
                    className={className}
                    key={option.id}
                    onClick={() => !feedback && !busy && setSelection(option.id)}
                  >
                    <input
                      type="radio"
                      name="answer"
                      value={option.id}
                      checked={isSelected}
                      disabled={Boolean(feedback) || busy}
                      onChange={() => setSelection(option.id)}
                    />
                    <span className="option-key">
                      {feedback && isCorrectOption ? <CheckIcon /> : isWrong ? <CloseIcon /> : optionLabel(optionIndex, locale)}
                    </span>
                    <span className="option-text" dir="auto">{isolateLtr(option.text)}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="option-list" role="radiogroup" aria-label={t("play.trueOrFalse")}>
              {[true, false].map((value) => {
                const isSelected = selection === value;
                const isCorrectOption = feedback?.correct_answer === value;
                const isWrong = Boolean(feedback && isSelected && !feedback.is_correct);
                const className = [
                  "option",
                  isSelected ? "selected" : "",
                  feedback && isCorrectOption ? "correct" : "",
                  isWrong ? "wrong" : "",
                ].filter(Boolean).join(" ");
                return (
                  <label
                    className={className}
                    key={String(value)}
                    onClick={() => !feedback && !busy && setSelection(value)}
                  >
                    <input
                      type="radio"
                      name="answer"
                      value={String(value)}
                      checked={isSelected}
                      disabled={Boolean(feedback) || busy}
                      onChange={() => setSelection(value)}
                    />
                    <span className="option-key">{feedback && isCorrectOption ? <CheckIcon /> : isWrong ? <CloseIcon /> : booleanLabel(value, locale)}</span>
                    <span className="option-text">{value ? t("design.true") : t("design.false")}</span>
                  </label>
                );
              })}
            </div>
          )}

          {feedback ? (
            <div className={`feedback ${feedback.is_correct ? "correct" : "wrong"}`} role="status">
              <span className="feedback-icon">
                {feedback.is_correct ? <CheckIcon /> : <CloseIcon />}
              </span>
              <div>
                <strong>{feedback.is_correct ? t("play.correct") : t("play.notQuite")}</strong>
                {!feedback.is_correct ? (
                  <p>
                    {isolateLtr(t("play.theAnswer").replace(
                      "{answer}",
                      question.type === "true_false"
                        ? feedback.correct_answer
                          ? t("design.true")
                          : t("design.false")
                        : (feedback.correct_option_text ?? "—"),
                    ))}
                  </p>
                ) : null}
                {feedback.explanation ? <p>{isolateLtr(feedback.explanation)}</p> : null}
              </div>
            </div>
          ) : null}

          {error ? <p className="error-text" role="alert">{error}</p> : null}
        </div>
      </div>

      <footer className="player-footer">
        <p className="player-note">{t("play.saved")}</p>
        <div className="player-actions">
          {!feedback && selection === null ? <span className="player-hint">{t("play.pickAnswer")}</span> : null}
          {!feedback ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={submit} disabled={selection === null || busy}>
              {t("play.check")} <ArrowIcon />
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" onClick={next} disabled={busy}>
              {isLast ? <>{t("play.seeResults")} <SparkIcon /></> : <>{t("play.continue")} <ArrowIcon /></>}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
