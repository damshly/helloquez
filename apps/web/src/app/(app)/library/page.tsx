import Link from "next/link";
import { serverFetch } from "@/lib/api";
import type { QuizSummary } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatPercent, formatRelative } from "@/lib/i18n";
import { DeleteQuizButton } from "@/components/delete-quiz-button";
import { ArrowIcon, ImportIcon, LibraryIcon, PenIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quiz library" };

export default async function LibraryPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { quizzes } = await serverFetch<{ quizzes: QuizSummary[] }>("/v1/quizzes");

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.library"]}</p>
          <h1 className="display page-title">{t["library.title"]}</h1>
          <p className="page-lede">{t["library.description"]}</p>
        </div>
        <div className="page-actions">
          <Link href="/import" className="btn btn-primary"><ImportIcon /> {t["library.import"]}</Link>
          <Link href="/design" className="btn btn-secondary"><PenIcon /> {t["library.design"]}</Link>
        </div>
      </header>

      {quizzes.length === 0 ? (
        <div className="empty">
          <LibraryIcon style={{ width: "1.8rem", height: "1.8rem", color: "var(--accent)" }} />
          <h2>{t["library.empty"]}</h2>
          <p>{t["library.emptyBody"]}</p>
          <Link href="/import" className="btn btn-primary"><ImportIcon /> {t["library.import"]}</Link>
        </div>
      ) : (
        <div className="quiz-list">
          {quizzes.map((quiz) => (
            <article className="quiz-card" key={quiz.id}>
              <div className="quiz-card-main">
                <div className="row">
                  <Link href={`/library/${quiz.id}`} className="quiz-card-title">{quiz.title}</Link>
                  <span className={`badge${quiz.source === "system" ? " accent" : quiz.source === "designed" ? " warm" : ""}`}>
                    {quiz.source === "system"
                      ? t["library.source.system"]
                      : quiz.source === "designed"
                        ? t["library.source.designed"]
                        : t["library.source.import"]}
                  </span>
                  {quiz.is_owner ? <span className="badge">{t["library.by"]}</span> : null}
                </div>
                {quiz.description ? <p className="quiz-card-desc">{quiz.description}</p> : null}
                <div className="quiz-meta">
                  <span>{t["library.questions"].replace("{count}", String(quiz.question_count))}</span>
                  <span>·</span>
                  <span>{t["library.attempts"].replace("{count}", String(quiz.completed_attempts))}</span>
                  {quiz.best_accuracy !== null ? (
                    <><span>·</span><span>{t["library.best"].replace("{value}", formatPercent(quiz.best_accuracy, locale))}</span></>
                  ) : null}
                  {quiz.total_xp > 0 ? <><span>·</span><span>{quiz.total_xp} {t["common.xp"]}</span></> : null}
                  {quiz.updated_at ? <><span>·</span><span>{formatRelative(quiz.updated_at, locale)}</span></> : null}
                </div>
              </div>
              <div className="quiz-actions">
                <Link href={`/play/${quiz.id}`} className="btn btn-primary btn-sm">
                  {quiz.in_progress_attempt_id ? t["library.resume"] : t["library.start"]}
                  <ArrowIcon />
                </Link>
                <Link href={`/library/${quiz.id}`} className="btn btn-secondary btn-sm">{t["library.details"]}</Link>
                {quiz.is_owner ? (
                  <Link href={`/design/${quiz.id}`} className="btn btn-ghost btn-sm">{t["library.edit"]}</Link>
                ) : null}
                {quiz.is_owner ? (
                  <DeleteQuizButton quizId={quiz.id} quizTitle={quiz.title} attempts={quiz.completed_attempts} />
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
