import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, serverFetch } from "@/lib/api";
import type { QuizDetail, QuizSummary } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatNumber, formatPercent, formatRelative } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { DeleteQuizButton } from "@/components/delete-quiz-button";
import { BrandMark } from "@/components/brand-mark";
import { ArrowIcon, ImportIcon, PenIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  try {
    const detail = await serverFetch<QuizDetail>(`/v1/quizzes/${quizId}`);
    return { title: detail.quiz.title };
  } catch {
    return { title: "Quiz" };
  }
}

export default async function QuizDetailPage({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  const locale = await getLocale();
  const t = getDictionary(locale);

  let detail: QuizDetail;
  let summary: QuizSummary | undefined;
  try {
    const [loadedDetail, library] = await Promise.all([
      serverFetch<QuizDetail>(`/v1/quizzes/${quizId}`),
      serverFetch<{ quizzes: QuizSummary[] }>("/v1/quizzes"),
    ]);
    detail = loadedDetail;
    summary = library.quizzes.find((quiz) => quiz.id === quizId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <>
      <Link href="/library" className="back-link">
        <span aria-hidden="true">←</span> {t["quiz.back"]}
      </Link>

      <header className="page-head quiz-head">
        <div className="quiz-head-main">
          <div className="quiz-head-mark"><BrandMark size={44} /></div>
          <div>
            <p className="eyebrow">
              {detail.quiz.source === "system" ? t["quiz.system"] : detail.quiz.is_owner ? t["quiz.owner"] : t["nav.library"]}
            </p>
            <h1 className="page-title" dir="auto">{isolateLtr(detail.quiz.title)}</h1>
            <p className="page-lede" dir="auto">{isolateLtr(detail.quiz.description || t["common.noData"])}</p>
          </div>
        </div>
        <div className="page-actions">
          <Link href={`/play/${detail.quiz.id}`} className="btn btn-primary btn-lg">
            {summary?.in_progress_attempt_id ? t["quiz.resume"] : t["quiz.start"]}
            <ArrowIcon />
          </Link>
          {detail.quiz.is_owner ? (
            <Link href={`/design/${detail.quiz.id}`} className="btn btn-secondary"><PenIcon /> {t["quiz.edit"]}</Link>
          ) : null}
          {detail.quiz.is_owner ? (
            <DeleteQuizButton quizId={detail.quiz.id} quizTitle={detail.quiz.title} attempts={summary?.completed_attempts ?? 0} />
          ) : null}
        </div>
      </header>

      <section className="detail-stats" aria-label={t["stats.title"]}>
        <div>
          <span>{t["quiz.questions"]}</span>
          <strong>{formatNumber(detail.questions.length, locale)}</strong>
          <small>{t["common.questions"]}</small>
        </div>
        <div>
          <span>{t["stats.attempts"]}</span>
          <strong>{formatNumber(summary?.completed_attempts ?? 0, locale)}</strong>
          <small>{t["common.attempts"]}</small>
        </div>
        <div>
          <span>{t["stats.best"]}</span>
          <strong>
            {summary?.best_accuracy !== null && summary?.best_accuracy !== undefined
              ? formatPercent(summary.best_accuracy, locale)
              : "—"}
          </strong>
          <small>{t["stats.accuracy"]}</small>
        </div>
        <div className="is-xp">
          <span>{t["stats.xpEarned"]}</span>
          <strong>{formatNumber(summary?.total_xp ?? 0, locale)}</strong>
          <small>{t["common.xp"]}</small>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <p className="eyebrow">{t["quiz.preview"]}</p>
            <h2 className="section-title">{t["quiz.questions"]}</h2>
          </div>
          <span className="section-note">
            {summary && summary.completed_attempts > 0
              ? formatRelative(summary.updated_at, locale)
              : t["quiz.notAttempted"]}
          </span>
        </div>
        <ol className="question-preview-list">
          {detail.questions.map((question, index) => (
            <li className="question-preview-item" key={question.id}>
              <span className="question-preview-index">{formatNumber(index + 1, locale)}</span>
              <span className="question-preview-main">
                <strong dir="auto">{isolateLtr(question.prompt)}</strong>
                <small>
                  {question.type === "multiple_choice" ? t["import.multipleChoice"] : t["import.trueFalse"]}
                  {question.type === "multiple_choice" ? ` · ${formatNumber(question.options.length, locale)} ${t["import.options"]}` : ""}
                </small>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <p className="quiz-foot-note">
        <ImportIcon />
        {detail.quiz.source === "system" ? t["landing.sample"] : t["quiz.owner"]}
      </p>
    </>
  );
}
