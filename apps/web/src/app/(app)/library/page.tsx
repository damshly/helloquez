import Link from "next/link";
import { serverFetch } from "@/lib/api";
import type { QuizSummary } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatNumber, formatPercent, formatRelative } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { DeleteQuizButton } from "@/components/delete-quiz-button";
import { BrandMark } from "@/components/brand-mark";
import { ArrowIcon, CheckIcon, ImportIcon, LibraryIcon, PenIcon, SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quiz library" };

function sourceLabel(quiz: QuizSummary, t: ReturnType<typeof getDictionary>) {
  return quiz.source === "system"
    ? t["library.source.system"]
    : quiz.source === "designed"
      ? t["library.source.designed"]
      : t["library.source.import"];
}

export default async function LibraryPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { quizzes } = await serverFetch<{ quizzes: QuizSummary[] }>("/v1/quizzes");
  const featured = quizzes.find((quiz) => quiz.in_progress_attempt_id) ?? quizzes[0];
  const rest = featured ? quizzes.filter((quiz) => quiz.id !== featured.id) : [];
  const completedCount = quizzes.filter((quiz) => quiz.completed_attempts > 0).length;

  return (
    <>
      <header className="page-head library-head">
        <div>
          <p className="eyebrow">{t["library.courses"]}</p>
          <h1 className="page-title">{t["library.title"]}</h1>
          <p className="page-lede">{t["library.courseBody"]}</p>
        </div>
        <div className="page-actions">
          <Link href="/import" className="btn btn-primary"><ImportIcon /> {t["library.import"]}</Link>
          <Link href="/design" className="btn btn-secondary"><PenIcon /> {t["library.design"]}</Link>
        </div>
      </header>

      {quizzes.length === 0 ? (
        <div className="empty">
          <span className="empty-mascot"><LibraryIcon /></span>
          <h2>{t["library.empty"]}</h2>
          <p>{t["library.emptyBody"]}</p>
          <div className="row center-row">
            <Link href="/import" className="btn btn-primary"><ImportIcon /> {t["library.import"]}</Link>
            <Link href="/design" className="btn btn-secondary"><PenIcon /> {t["library.design"]}</Link>
          </div>
        </div>
      ) : (
        <>
          {featured ? (
            <section className="course-hero" aria-labelledby="course-hero-title">
              <div className="course-hero-mark">
                <BrandMark size={54} />
                <span className="course-hero-badge">
                  {featured.in_progress_attempt_id ? <SparkIcon /> : <CheckIcon />}
                </span>
              </div>
              <div className="course-hero-copy">
                <div className="course-hero-kicker">
                  <span className="badge accent">
                    {featured.in_progress_attempt_id ? t["library.featured"] : sourceLabel(featured, t)}
                  </span>
                  <span>{featured.completed_attempts > 0 ? t["dashboard.keepGoing"] : t["dashboard.start"]}</span>
                </div>
                <h2 id="course-hero-title" dir="auto">{isolateLtr(featured.title)}</h2>
                <p dir="auto">{isolateLtr(featured.description || t["common.noData"])}</p>
                <div className="course-meta">
                  <span>{t["library.questions"].replace("{count}", formatNumber(featured.question_count, locale))}</span>
                  <span>{t["library.attempts"].replace("{count}", formatNumber(featured.completed_attempts, locale))}</span>
                  {featured.best_accuracy !== null ? (
                    <span>{t["library.best"].replace("{value}", formatPercent(featured.best_accuracy, locale))}</span>
                  ) : null}
                  {featured.total_xp > 0 ? <span>{formatNumber(featured.total_xp, locale)} {t["common.xp"]}</span> : null}
                </div>
              </div>
              <div className="course-hero-actions">
                <Link href={`/play/${featured.id}`} className="btn btn-primary btn-lg">
                  {featured.in_progress_attempt_id ? t["library.resume"] : t["library.start"]}
                  <ArrowIcon />
                </Link>
                <Link href={`/library/${featured.id}`} className="btn btn-ghost">
                  {t["library.details"]}
                </Link>
              </div>
            </section>
          ) : null}

          <section className="section library-section">
            <div className="section-head">
              <div>
                <p className="eyebrow">{formatNumber(completedCount, locale)} / {formatNumber(quizzes.length, locale)}</p>
                <h2 className="section-title">{t["library.all"]}</h2>
              </div>
              <span className="section-count">{formatNumber(quizzes.length, locale)}</span>
            </div>
            {rest.length === 0 ? (
              <div className="mini-empty">
                <span className="mini-empty-icon"><SparkIcon /></span>
                <p>{t["dashboard.noRecent"]}</p>
                <Link href="/import" className="btn btn-secondary btn-sm">{t["library.addCourse"]}</Link>
              </div>
            ) : (
            <div className="course-grid">
              {rest.map((quiz, index) => {
                const started = quiz.completed_attempts > 0;
                return (
                  <article className="course-card" key={quiz.id}>
                    <div className={`course-icon tone-${index % 3}`}>
                      {quiz.in_progress_attempt_id ? <SparkIcon /> : started ? <CheckIcon /> : <LibraryIcon />}
                    </div>
                    <div className="course-card-top">
                      <span className={`badge${quiz.source === "system" ? " accent" : ""}`}>
                        {sourceLabel(quiz, t)}
                      </span>
                      {quiz.is_owner ? <span className="badge">{t["library.by"]}</span> : null}
                    </div>
                    <Link href={`/library/${quiz.id}`} className="course-card-title" dir="auto">{isolateLtr(quiz.title)}</Link>
                    {quiz.description ? <p className="course-card-desc" dir="auto">{isolateLtr(quiz.description)}</p> : null}
                    <div className="course-meta">
                      <span>{t["library.questions"].replace("{count}", formatNumber(quiz.question_count, locale))}</span>
                      <span>{formatNumber(quiz.completed_attempts, locale)} {t["common.attempts"]}</span>
                      {quiz.best_accuracy !== null ? (
                        <span>{t["library.best"].replace("{value}", formatPercent(quiz.best_accuracy, locale))}</span>
                      ) : null}
                    </div>
                    <div className="course-card-progress" aria-hidden="true">
                      <span style={{ width: `${started ? Math.max(8, (quiz.best_accuracy ?? 0) * 100) : 0}%` }} />
                    </div>
                    <div className="course-card-foot">
                      <span className="course-updated">{formatRelative(quiz.updated_at, locale)}</span>
                      <div className="course-actions">
                        <Link href={`/play/${quiz.id}`} className="btn btn-primary btn-sm">
                          {quiz.in_progress_attempt_id ? t["library.resume"] : t["library.start"]}
                          <ArrowIcon />
                        </Link>
                        {quiz.is_owner ? (
                          <Link href={`/design/${quiz.id}`} className="btn btn-ghost btn-sm">{t["library.edit"]}</Link>
                        ) : null}
                        {quiz.is_owner ? (
                          <DeleteQuizButton quizId={quiz.id} quizTitle={quiz.title} attempts={quiz.completed_attempts} />
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
