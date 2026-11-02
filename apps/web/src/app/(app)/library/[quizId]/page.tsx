import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, serverFetch } from "@/lib/api";
import type { QuizDetail, QuizSummary } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatPercent, formatRelative } from "@/lib/i18n";
import { DeleteQuizButton } from "@/components/delete-quiz-button";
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
      <div className="row" style={{ marginBlockEnd: "1rem" }}>
        <Link href="/library" className="btn btn-ghost btn-sm">← {t["quiz.back"]}</Link>
      </div>
      <header className="page-head">
        <div>
          <p className="eyebrow">
            {detail.quiz.source === "system" ? t["quiz.system"] : detail.quiz.is_owner ? t["quiz.owner"] : t["nav.library"]}
          </p>
          <h1 className="display page-title">{detail.quiz.title}</h1>
          <p className="page-lede">{detail.quiz.description || t["common.noData"]}</p>
        </div>
        <div className="page-actions">
          <Link href={`/play/${detail.quiz.id}`} className="btn btn-primary">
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

      <section className="stat-grid" aria-label={t["stats.title"]} style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="stat">
          <p className="stat-label">{t["stats.quizzes"]}</p>
          <p className="stat-value">{detail.questions.length}</p>
          <p className="stat-note">{t["common.questions"]}</p>
        </div>
        <div className="stat">
          <p className="stat-label">{t["stats.attempts"]}</p>
          <p className="stat-value">{summary?.completed_attempts ?? 0}</p>
          <p className="stat-note">{t["common.attempts"]}</p>
        </div>
        <div className="stat">
          <p className="stat-label">{t["stats.best"]}</p>
          <p className="stat-value">
            {summary?.best_accuracy !== null && summary?.best_accuracy !== undefined
              ? formatPercent(summary.best_accuracy, locale)
              : "—"}
          </p>
          <p className="stat-note">{t["stats.accuracy"]}</p>
        </div>
        <div className="stat">
          <p className="stat-label">{t["stats.xpEarned"]}</p>
          <p className="stat-value">{summary?.total_xp ?? 0}</p>
          <p className="stat-note">{t["common.xp"]}</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">{t["quiz.questions"]}</h2>
          <span className="mono small muted">
            {summary && summary.completed_attempts > 0
              ? formatRelative(summary.updated_at, locale)
              : t["quiz.notAttempted"]}
          </span>
        </div>
        <ol className="list">
          {detail.questions.map((question, index) => (
            <li className="list-item" key={question.id}>
              <span className="mono small muted" style={{ width: "2rem" }}>{String(index + 1).padStart(2, "0")}</span>
              <span className="list-main">
                <span className="list-title" style={{ whiteSpace: "normal" }}>{question.prompt}</span>
                <span className="list-sub">
                  {question.type === "multiple_choice" ? t["import.multipleChoice"] : t["import.trueFalse"]}
                  {question.type === "multiple_choice" ? ` · ${question.options.length} ${t["import.options"]}` : ""}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <p className="section small muted">
        <ImportIcon style={{ verticalAlign: "middle", marginInlineEnd: "0.35rem" }} />
        {detail.quiz.source === "system" ? t["landing.sample"] : t["quiz.owner"]}
      </p>
    </>
  );
}
