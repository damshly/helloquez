import Link from "next/link";
import { getSessionUser, serverFetch } from "@/lib/api";
import type { Dashboard, QuizSummary } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatNumber, formatPercent, formatRelative } from "@/lib/i18n";
import {
  ArrowIcon,
  ChartIcon,
  FlameIcon,
  ImportIcon,
  PenIcon,
  SparkIcon,
} from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

function weekday(date: string, locale: "en" | "ar") {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    weekday: "short",
  }).format(new Date(`${date}T12:00:00`));
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [stats, library] = await Promise.all([
    serverFetch<Dashboard>("/v1/stats"),
    serverFetch<{ quizzes: QuizSummary[] }>("/v1/quizzes"),
  ]);
  const resumable = library.quizzes.find((quiz) => quiz.in_progress_attempt_id);
  const maxAttempts = Math.max(1, ...stats.daily.map((day) => day.attempts));

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.dashboard"]}</p>
          <h1 className="display page-title">
            {stats.completed_sessions === 0
              ? t["dashboard.title"]
              : t["dashboard.welcome"].replace("{name}", user.display_name || t["nav.member"])}
          </h1>
          <p className="page-lede">{t["dashboard.description"]}</p>
        </div>
        <div className="page-actions">
          <Link href={resumable ? `/play/${resumable.id}` : "/library"} className="btn btn-primary">
            {resumable ? t["dashboard.resume"] : t["dashboard.start"]}
            <ArrowIcon />
          </Link>
          <Link href="/import" className="btn btn-secondary">
            <ImportIcon /> {t["dashboard.import"]}
          </Link>
          <Link href="/design" className="btn btn-ghost">
            <PenIcon /> {t["dashboard.design"]}
          </Link>
        </div>
      </header>

      {stats.quiz_count === 0 ? (
        <div className="empty">
          <ChartIcon style={{ width: "1.8rem", height: "1.8rem", color: "var(--accent)" }} />
          <h2>{t["library.empty"]}</h2>
          <p>{t["library.emptyBody"]}</p>
          <Link href="/import" className="btn btn-primary">
            <ImportIcon /> {t["library.import"]}
          </Link>
        </div>
      ) : (
        <>
          <section className="stat-grid" aria-label={t["stats.title"]}>
            <div className="stat">
              <p className="stat-label">{t["stats.totalXp"]}</p>
              <p className="stat-value">{formatNumber(stats.total_xp, locale)}</p>
              <p className="stat-note">{t["common.xp"]}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.quizzes"]}</p>
              <p className="stat-value">{formatNumber(stats.quiz_count, locale)}</p>
              <p className="stat-note">{t["nav.library"]}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.sessions"]}</p>
              <p className="stat-value">{formatNumber(stats.completed_sessions, locale)}</p>
              <p className="stat-note">{t["common.sessions"]}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.accuracy"]}</p>
              <p className="stat-value">{formatPercent(stats.accuracy, locale)}</p>
              <p className="stat-note">{formatNumber(stats.correct_answers, locale)}/{formatNumber(stats.total_answers, locale)}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.streak"]}</p>
              <p className="stat-value">{formatNumber(stats.current_streak, locale)}</p>
              <p className="stat-note">{t["dashboard.streakBest"].replace("{count}", String(stats.longest_streak))}</p>
            </div>
          </section>

          <div className="grid-2 section">
            <section>
              <div className="section-head">
                <h2 className="section-title">{t["dashboard.thisWeek"]}</h2>
                <span className="mono small muted">
                  {formatNumber(stats.daily.reduce((sum, day) => sum + day.xp, 0), locale)} {t["common.xp"]} ·{" "}
                  {formatNumber(stats.daily.reduce((sum, day) => sum + day.attempts, 0), locale)} {t["common.sessions"]}
                </span>
              </div>
              <div className="panel">
                <div className="activity">
                  {stats.daily.map((day) => {
                    const height = Math.max(4, Math.round((day.attempts / maxAttempts) * 90));
                    return (
                      <div className="activity-day" key={day.date}>
                        <span className="activity-xp">{day.xp > 0 ? `+${day.xp}` : "·"}</span>
                        <div
                          className={`activity-bar${day.attempts === 0 ? " empty-bar" : ""}`}
                          style={{ height: `${height}%` }}
                          title={`${day.date}: ${day.attempts} / ${day.xp} XP`}
                        />
                        <span className="activity-label">{weekday(day.date, locale)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {resumable ? (
                <Link
                  href={`/play/${resumable.id}`}
                  className="card"
                  style={{ display: "flex", alignItems: "center", gap: "0.9rem", padding: "1rem", marginBlockStart: "1rem" }}
                >
                  <span className="feature-mark"><SparkIcon /></span>
                  <span style={{ flex: 1 }}>
                    <span className="eyebrow" style={{ color: "var(--accent)" }}>{t["dashboard.resumable"]}</span>
                    <span className="list-title">{resumable.title}</span>
                  </span>
                  <ArrowIcon />
                </Link>
              ) : null}
            </section>

            <section>
              <div className="section-head">
                <h2 className="section-title">{t["dashboard.recent"]}</h2>
                <Link href="/stats" className="section-link">{t["dashboard.seeAll"]}</Link>
              </div>
              {stats.recent.length === 0 ? (
                <p className="panel muted small">{t["dashboard.noRecent"]}</p>
              ) : (
                <ul className="list">
                  {stats.recent.map((entry) => (
                    <li className="list-item" key={entry.attempt_id}>
                      <span className="review-mark" style={{ background: "var(--warm-tint)", color: "var(--warm)" }}>
                        <SparkIcon />
                      </span>
                      <Link href={`/results/${entry.attempt_id}`} className="list-main">
                        <span className="list-title">{entry.quiz_title}</span>
                        <span className="list-sub">
                          {entry.correct_count}/{entry.total_questions} · {formatPercent(entry.accuracy, locale)} ·{" "}
                          {formatRelative(entry.completed_at, locale)}
                        </span>
                      </Link>
                      <span className="list-value">+{entry.xp_awarded}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">{t["nav.library"]}</h2>
              <Link href="/library" className="section-link">{t["dashboard.seeAll"]}</Link>
            </div>
            <div className="quiz-list">
              {library.quizzes.slice(0, 4).map((quiz) => (
                <article className="quiz-card" key={quiz.id}>
                  <div className="quiz-card-main">
                    <Link href={`/library/${quiz.id}`} className="quiz-card-title">{quiz.title}</Link>
                    <p className="quiz-card-desc">{quiz.description || t["common.noData"]}</p>
                    <div className="quiz-meta">
                      <span>{t["library.questions"].replace("{count}", String(quiz.question_count))}</span>
                      <span>·</span>
                      <span>{t["library.attempts"].replace("{count}", String(quiz.completed_attempts))}</span>
                      {quiz.best_accuracy !== null ? (
                        <><span>·</span><span>{t["library.best"].replace("{value}", formatPercent(quiz.best_accuracy, locale))}</span></>
                      ) : null}
                    </div>
                  </div>
                  <div className="quiz-actions">
                    <Link href={`/play/${quiz.id}`} className="btn btn-secondary btn-sm">
                      {quiz.in_progress_attempt_id ? t["library.resume"] : t["library.start"]}
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {stats.current_streak > 0 ? (
            <section className="panel section" style={{ display: "flex", alignItems: "center", gap: "0.9rem" }}>
              <span className="feature-mark" style={{ background: "var(--warm-tint)", color: "var(--warm)" }}><FlameIcon /></span>
              <p>
                <strong>{t["dashboard.streak"].replace("{count}", String(stats.current_streak))}</strong>{" "}
                <span className="muted small">{t["stats.def.streak"]}</span>
              </p>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}
