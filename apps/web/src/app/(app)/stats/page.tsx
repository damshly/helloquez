import Link from "next/link";
import { serverFetch } from "@/lib/api";
import type { Dashboard, HistoryItem } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatDate, formatNumber, formatPercent } from "@/lib/i18n";
import { ChartIcon, SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Statistics" };

function weekday(date: string, locale: "en" | "ar") {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", { weekday: "short" }).format(
    new Date(`${date}T12:00:00`),
  );
}

export default async function StatsPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [stats, history] = await Promise.all([
    serverFetch<Dashboard>("/v1/stats"),
    serverFetch<{ attempts: HistoryItem[] }>("/v1/attempts?limit=20"),
  ]);
  const maxAttempts = Math.max(1, ...stats.daily.map((day) => day.attempts));

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.stats"]}</p>
          <h1 className="display page-title">{t["stats.title"]}</h1>
          <p className="page-lede">{t["stats.description"]}</p>
        </div>
        <div className="page-actions">
          <Link href="/library" className="btn btn-secondary">{t["library.title"]}</Link>
        </div>
      </header>

      {stats.completed_sessions === 0 ? (
        <div className="empty">
          <ChartIcon style={{ width: "1.8rem", height: "1.8rem", color: "var(--accent)" }} />
          <h2>{t["stats.noSessions"]}</h2>
          <p>{t["stats.description"]}</p>
          <Link href="/library" className="btn btn-primary">{t["library.start"]}</Link>
        </div>
      ) : (
        <>
          <section className="stat-grid" aria-label={t["stats.title"]}>
            <div className="stat">
              <p className="stat-label">{t["stats.totalXp"]}</p>
              <p className="stat-value">{formatNumber(stats.total_xp, locale)}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.quizzes"]}</p>
              <p className="stat-value">{formatNumber(stats.quiz_count, locale)}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.sessions"]}</p>
              <p className="stat-value">{formatNumber(stats.completed_sessions, locale)}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.accuracy"]}</p>
              <p className="stat-value">{formatPercent(stats.accuracy, locale)}</p>
            </div>
            <div className="stat">
              <p className="stat-label">{t["stats.streak"]}</p>
              <p className="stat-value">{formatNumber(stats.current_streak, locale)}</p>
              <p className="stat-note">{t["stats.longest"]}: {stats.longest_streak}</p>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">{t["stats.activity"]}</h2>
              <span className="mono small muted">
                {formatNumber(stats.daily.reduce((sum, day) => sum + day.xp, 0), locale)} {t["common.xp"]}
              </span>
            </div>
            <div className="panel">
              <div className="activity">
                {stats.daily.map((day) => {
                  const height = Math.max(4, Math.round((day.attempts / maxAttempts) * 90));
                  return (
                    <div className="activity-day" key={day.date}>
                      <span className="activity-xp">{day.xp > 0 ? `+${day.xp}` : "·"}</span>
                      <div className={`activity-bar${day.attempts === 0 ? " empty-bar" : ""}`} style={{ height: `${height}%` }} />
                      <span className="activity-label">{weekday(day.date, locale)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="section">
            <div className="section-head"><h2 className="section-title">{t["stats.byQuiz"]}</h2></div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t["stats.quizzes"]}</th>
                    <th className="num">{t["stats.attempts"]}</th>
                    <th className="num">{t["stats.best"]}</th>
                    <th className="num">{t["stats.xpEarned"]}</th>
                    <th className="num">{t["stats.lastPlayed"]}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.quizzes.map((quiz) => (
                    <tr key={quiz.quiz_id}>
                      <td><Link href={`/library/${quiz.quiz_id}`} style={{ fontWeight: 600 }}>{quiz.title}</Link></td>
                      <td className="num">{quiz.completed_attempts}</td>
                      <td className="num">{quiz.best_accuracy ? formatPercent(quiz.best_accuracy, locale) : "—"}</td>
                      <td className="num">{quiz.total_xp}</td>
                      <td className="num">{quiz.last_attempt_at ? formatDate(quiz.last_attempt_at, locale) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">{t["stats.history"]}</h2>
              <span className="mono small muted">{stats.completed_sessions} {t["common.sessions"]}</span>
            </div>
            {history.attempts.length === 0 ? (
              <p className="panel muted small">{t["stats.noSessions"]}</p>
            ) : (
              <ul className="list">
                {history.attempts.map((item) => (
                  <li className="list-item" key={item.attempt.id}>
                    <span className="review-mark" style={{ background: "var(--warm-tint)", color: "var(--warm)" }}><SparkIcon /></span>
                    <Link href={`/results/${item.attempt.id}`} className="list-main">
                      <span className="list-title">{item.quiz_title}</span>
                      <span className="list-sub">
                        {formatDate(item.attempt.completed_at ?? item.attempt.started_at, locale)} ·{" "}
                        {item.attempt.correct_count}/{item.attempt.total_questions} ·{" "}
                        {formatPercent(item.attempt.accuracy, locale)}
                      </span>
                    </Link>
                    <span className="list-value">+{item.attempt.xp_awarded}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel section">
            <h2 className="eyebrow">{t["stats.definitions"]}</h2>
            <dl className="stack small" style={{ marginBlockStart: "0.7rem" }}>
              <div><dt style={{ fontWeight: 600 }}>{t["stats.accuracy"]}</dt><dd className="muted">{t["stats.def.accuracy"]}</dd></div>
              <div><dt style={{ fontWeight: 600 }}>{t["stats.sessions"]}</dt><dd className="muted">{t["stats.def.sessions"]}</dd></div>
              <div><dt style={{ fontWeight: 600 }}>{t["stats.streak"]}</dt><dd className="muted">{t["stats.def.streak"]}</dd></div>
              <div><dt style={{ fontWeight: 600 }}>{t["stats.totalXp"]}</dt><dd className="muted">{t["stats.def.xp"]}</dd></div>
            </dl>
          </section>
        </>
      )}
    </>
  );
}
