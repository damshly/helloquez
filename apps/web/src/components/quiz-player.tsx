"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserFetch, errorMessage } from "@/lib/api-client";
import type { AttemptState, AttemptView, Feedback, PlayerQuestion } from "@/lib/api-types";
import { useI18n } from "./i18n-provider";
import { ArrowIcon, CheckIcon, CloseIcon, SparkIcon } from "./icons";

interface Props {
  state: AttemptState;
}

export function QuizPlayer({ state }: Props) {
  const router = useRouter();
  const { t } = useI18n();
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

  return (
    <div className="player">
      <div className="player-head">
        <div>
          <p className="eyebrow">{t("play.inProgress")}</p>
          <p className="player-title">{state.quiz_title}</p>
        </div>
        <div className="row">
          <span className="player-progress-note">{t("play.correctCount").replace("{correct}", String(correctCount)).replace("{total}", String(questions.length))}</span>
          <button type="button" className="player-quit" onClick={quit} disabled={busy}>
            {t("play.quit")}
          </button>
        </div>
      </div>

      {questions.length <= 12 ? (
        <div className="trail" aria-label={t("play.inProgress")}>
          {questions.map((item, itemIndex) => (
            <span
              key={item.id}
              className={`trail-dot${answers.has(item.id) ? " done" : itemIndex === index ? " current" : ""}`}
            />
          ))}
        </div>
      ) : (
        <div className="trail" role="progressbar" aria-valuenow={answered} aria-valuemin={0} aria-valuemax={questions.length}>
          <span className="trail-dot done" style={{ flex: answered || 0.01 }} />
          <span className="trail-dot" style={{ flex: Math.max(0.01, questions.length - answered) }} />
        </div>
      )}

      <div className="question-card">
        <p className="eyebrow">
          {t("play.questionOf").replace("{current}", String(index + 1)).replace("{total}", String(questions.length))} ·{" "}
          {question.type === "multiple_choice" ? t("play.chooseOne") : t("play.trueOrFalse")}
        </p>
        <h1 className="question-prompt">{question.prompt}</h1>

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
                <label className={className} key={option.id}>
                  <input
                    type="radio"
                    name="answer"
                    value={option.id}
                    checked={isSelected}
                    disabled={Boolean(feedback) || busy}
                    onChange={() => setSelection(option.id)}
                  />
                  <span className="option-key">
                    {feedback && isCorrectOption ? <CheckIcon /> : isWrong ? <CloseIcon /> : String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span className="option-text">{option.text}</span>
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
                <label className={className} key={String(value)}>
                  <input
                    type="radio"
                    name="answer"
                    value={String(value)}
                    checked={isSelected}
                    disabled={Boolean(feedback) || busy}
                    onChange={() => setSelection(value)}
                  />
                  <span className="option-key">{feedback && isCorrectOption ? <CheckIcon /> : isWrong ? <CloseIcon /> : value ? "T" : "F"}</span>
                  <span className="option-text">{value ? t("design.true") : t("design.false")}</span>
                </label>
              );
            })}
          </div>
        )}

        {feedback ? (
          <div className={`feedback ${feedback.is_correct ? "correct" : "wrong"}`} role="status">
            <strong>{feedback.is_correct ? t("play.correct") : t("play.notQuite")}</strong>
            {!feedback.is_correct ? (
              <p>
                {t("play.theAnswer").replace(
                  "{answer}",
                  question.type === "true_false"
                    ? feedback.correct_answer
                      ? t("design.true")
                      : t("design.false")
                    : (feedback.correct_option_text ?? "—"),
                )}
              </p>
            ) : null}
            {feedback.explanation ? <p style={{ marginBlockStart: "0.35rem" }}>{feedback.explanation}</p> : null}
          </div>
        ) : null}

        {error ? <p className="error-text" role="alert">{error}</p> : null}

        <div className="player-actions">
          {!feedback ? (
            <button type="button" className="btn btn-primary" onClick={submit} disabled={selection === null || busy}>
              {t("play.check")} <ArrowIcon />
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={next} disabled={busy}>
              {isLast ? <>{t("play.seeResults")} <SparkIcon /></> : <>{t("play.continue")} <ArrowIcon /></>}
            </button>
          )}
          {!feedback && selection === null ? <span className="small muted">{t("play.pickAnswer")}</span> : null}
        </div>
        <p className="player-note">{t("play.saved")}</p>
      </div>
    </div>
  );
}
