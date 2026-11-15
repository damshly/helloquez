import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { ApiError, serverFetch } from "@/lib/api";
import type { Review } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { BrandMark } from "@/components/brand-mark";
import { ArrowIcon, CheckIcon, CloseIcon, SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Results" };

function tierKey(bonusLabel: string) {
  if (bonusLabel === "Perfect run") return "results.tier.perfect";
  if (bonusLabel === "Great run") return "results.tier.high";
  if (bonusLabel === "Halfway there") return "results.tier.medium";
  return "results.tier.low";
}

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
  const perfect = review.attempt.accuracy === 1;
  const ringClass = perfect ? "" : review.attempt.accuracy >= 0.5 ? "mid" : "low";
  const tier = t[tierKey(review.attempt.bonus_label ?? "")];
  return (
    <>
      <header className="page-head results-head">
        <div>
          <p className="eyebrow">
            <span className="live-dot" aria-hidden="true" />
            {t["results.lessonComplete"]}
          </p>
          <h1 className="page-title" dir="auto">{isolateLtr(review.quiz_title)}</h1>
          <p className="page-lede">
            {t["results.finishedAt"].replace(
              "{value}",
              formatDateTime(review.attempt.completed_at ?? review.attempt.started_at, locale),
            )}
          </p>
        </div>
        <div className="page-actions">
          <Link href={`/play/${review.attempt.quiz_id}`} className="btn btn-primary">
            {t["results.tryAgain"]} <ArrowIcon />
          </Link>
          <Link href="/library" className="btn btn-secondary">{t["results.back"]}</Link>
        </div>
      </header>

      <section className={`result-hero ${perfect ? "is-perfect" : ""}`}>
        <div className="result-mascot">
          <span className="result-mascot-mark"><BrandMark size={54} /></span>
          <span className="result-mascot-bubble">{tier}</span>
        </div>
        <div
          className={`score-ring ${ringClass}`}
          style={{ "--score-progress": `${review.attempt.accuracy * 360}deg` } as CSSProperties}
        >
          <div>
            <div className="score-value">{formatPercent(review.attempt.accuracy, locale)}</div>
            <div className="score-label">{t["results.accuracy"]}</div>
          </div>
        </div>
        <div className="result-stats">
          <div>
            <span className="result-stat-icon is-correct"><CheckIcon /></span>
            <p className="result-stat-label">{t["results.correct"]}</p>
            <p className="result-stat-value">
              {formatNumber(review.attempt.correct_count, locale)}
              <span>/{formatNumber(review.attempt.total_questions, locale)}</span>
            </p>
          </div>
          <div>
            <span className="result-stat-icon is-xp"><SparkIcon /></span>
            <p className="result-stat-label">{t["results.xp"]}</p>
            <p className="result-stat-value is-xp">+{formatNumber(review.attempt.xp_awarded, locale)}</p>
          </div>
          <div>
            <span className="result-stat-icon is-missed"><CloseIcon /></span>
            <p className="result-stat-label">{t["results.missed"]}</p>
            <p className="result-stat-value">{formatNumber(wrong.length, locale)}</p>
          </div>
        </div>
      </section>

      <section className="section review-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">{t["results.review"]}</p>
            <h2 className="section-title">
              {wrong.length === 0
                ? t["results.everyCorrect"]
                : t["results.revisit"].replace("{count}", String(wrong.length))}
            </h2>
          </div>
          <span className="section-count">{formatNumber(review.entries.length, locale)}</span>
        </div>
        <ol className="review-list">
          {review.entries.map((entry) => (
            <li className={`review-item${entry.is_correct ? "" : " wrong"}`} key={entry.question_id}>
              <span className="review-mark">{entry.is_correct ? <CheckIcon /> : <CloseIcon />}</span>
              <div className="review-body">
                <p className="review-prompt" dir="auto">
                  <span className="review-number">{formatNumber(entry.position + 1, locale)}</span>
                  {isolateLtr(entry.prompt)}
                </p>
                <div className="review-answers">
                  {entry.type === "multiple_choice" ? (
                    <>
                      <span>
                        {t["results.yourAnswer"]}:{" "}
                        <b className={entry.is_correct ? "good" : "bad"}>{isolateLtr(entry.selected_option_text ?? "—")}</b>
                      </span>
                      {!entry.is_correct ? (
                        <span>
                          {t["results.correctAnswer"]}:{" "}
                          <b className="good">{isolateLtr(entry.correct_option_text ?? "—")}</b>
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <span>
                        {t["results.yourAnswer"]}:{" "}
                        <b className={entry.is_correct ? "good" : "bad"}>
                          {entry.selected_answer ? t["design.true"] : t["design.false"]}
                        </b>
                      </span>
                      {!entry.is_correct ? (
                        <span>
                          {t["results.correctAnswer"]}:{" "}
                          <b className="good">{entry.correct_answer ? t["design.true"] : t["design.false"]}</b>
                        </span>
                      ) : null}
                    </>
                  )}
                </div>
                {entry.explanation ? <p className="review-explanation" dir="auto">{isolateLtr(entry.explanation)}</p> : null}
              </div>
            </li>
          ))}
        </ol>
        <p className="xp-note">
          <SparkIcon /> {t["results.xpNote"]}
        </p>
      </section>
    </>
  );
}
