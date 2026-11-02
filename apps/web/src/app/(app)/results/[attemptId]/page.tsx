import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, serverFetch } from "@/lib/api";
import type { Review } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatDateTime, formatPercent } from "@/lib/i18n";
import { ArrowIcon, CheckIcon, CloseIcon, SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Results" };

export default async function ResultsPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const locale = await getLocale();
  const t = getDictionary(locale);

  let review: Review;
  try {
    review = await serverFetch<Review>(`/v1/attempts/${attemptId}/review`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) notFound();
    throw error;
  }

  const wrong = review.entries.filter((entry) => !entry.is_correct);
  const ringClass = review.attempt.accuracy === 1 ? "" : review.attempt.accuracy >= 0.5 ? "mid" : "low";
  const tier = review.attempt.bonus_label ?? "";

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["results.lessonComplete"]}</p>
          <h1 className="display page-title">{review.quiz_title}</h1>
          <p className="page-lede">
            {t["results.finishedAt"].replace(
              "{value}",
              formatDateTime(review.attempt.completed_at ?? review.attempt.started_at, locale),
            )}
            {tier ? ` · ${tier}` : ""}
          </p>
        </div>
        <div className="page-actions">
          <Link href={`/play/${review.attempt.quiz_id}`} className="btn btn-primary">
            {t["results.tryAgain"]} <ArrowIcon />
          </Link>
          <Link href="/library" className="btn btn-secondary">{t["results.back"]}</Link>
        </div>
      </header>

      <section className="result-hero">
        <div className={`score-ring ${ringClass}`}>
          <div>
            <div className="score-value">{formatPercent(review.attempt.accuracy, locale)}</div>
            <div className="score-label">{t["results.accuracy"]}</div>
          </div>
        </div>
        <div className="result-stats">
          <div>
            <p className="result-stat-label">{t["results.correct"]}</p>
            <p className="result-stat-value">
              {review.attempt.correct_count}
              <span className="muted" style={{ fontSize: "1rem" }}>/{review.attempt.total_questions}</span>
            </p>
          </div>
          <div>
            <p className="result-stat-label">{t["results.xp"]}</p>
            <p className="result-stat-value" style={{ color: "var(--warm)" }}>+{review.attempt.xp_awarded}</p>
          </div>
          <div>
            <p className="result-stat-label">{t["results.missed"]}</p>
            <p className="result-stat-value">{wrong.length}</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">{t["results.review"]}</h2>
          <span className="mono small muted">
            {wrong.length === 0
              ? t["results.everyCorrect"]
              : t["results.revisit"].replace("{count}", String(wrong.length))}
          </span>
        </div>
        <ol className="review-list">
          {review.entries.map((entry) => (
            <li className={`review-item${entry.is_correct ? "" : " wrong"}`} key={entry.question_id}>
              <div className="review-head">
                <span className="review-mark">{entry.is_correct ? <CheckIcon /> : <CloseIcon />}</span>
                <div style={{ flex: 1 }}>
                  <p className="review-prompt">
                    <span className="mono small muted" style={{ marginInlineEnd: "0.5rem" }}>
                      {String(entry.position + 1).padStart(2, "0")}
                    </span>
                    {entry.prompt}
                  </p>
                  <div className="review-answers">
                    {entry.type === "multiple_choice" ? (
                      <>
                        <span>
                          {t["results.yourAnswer"]}:{" "}
                          <span className={entry.is_correct ? "good" : "bad"}>{entry.selected_option_text ?? "—"}</span>
                        </span>
                        {!entry.is_correct ? (
                          <span>
                            {t["results.correctAnswer"]}:{" "}
                            <span className="good">{entry.correct_option_text ?? "—"}</span>
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span>
                          {t["results.yourAnswer"]}:{" "}
                          <span className={entry.is_correct ? "good" : "bad"}>
                            {entry.selected_answer ? t["design.true"] : t["design.false"]}
                          </span>
                        </span>
                        {!entry.is_correct ? (
                          <span>
                            {t["results.correctAnswer"]}:{" "}
                            <span className="good">{entry.correct_answer ? t["design.true"] : t["design.false"]}</span>
                          </span>
                        ) : null}
                      </>
                    )}
                  </div>
                  {entry.explanation ? <p className="review-explanation">{entry.explanation}</p> : null}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className="small muted" style={{ marginBlockStart: "1.2rem", display: "flex", gap: "0.35rem", alignItems: "center" }}>
          <SparkIcon /> {t["results.xpNote"]}
        </p>
      </section>
    </>
  );
}
