import Link from "next/link";
import { serverFetch } from "@/lib/api";
import type { Dashboard, HistoryItem } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatDate, formatNumber, formatPercent } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { ChartIcon, FlameIcon, SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Statistics" };

function weekday(date: string, locale: "en" | "ar") {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    weekday: locale === "ar" ? "narrow" : "short",
  }).format(new Date(`${date}T12:00:00`));
}

export default async function StatsPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const [stats, history] = await Promise.all([
    serverFetch<Dashboard>("/v1/stats"),
    serverFetch<{ attempts: HistoryItem[] }>("/v1/attempts?limit=20"),
  ]);
  const maxXp = Math.max(1, ...stats.daily.map((day) => day.xp));
  const weekXp = stats.daily.reduce((sum, day) => sum + day.xp, 0);

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.stats"]}</p>
          <h1 className="page-title">{t["stats.title"]}</h1>
          <p className="page-lede">{t["stats.description"]}</p>
        </div>
        <div className="page-actions">
          {stats.completed_sessions > 0 ? (
            <Link href="/library" className="btn btn-secondary">{t["library.start"]}</Link>
          ) : null}
        </div>
      </header>

      {stats.completed_sessions === 0 ? (
        <div className="empty">
          <span className="empty-mascot"><ChartIcon /></span>
          <h2>{t["stats.noSessions"]}</h2>
          <p>{t["stats.description"]}</p>
          <Link href="/library" className="btn btn-primary">{t["library.start"]}</Link>
        </div>
      ) : (
        <>
          <section className="stats-overview" aria-label={t["stats.title"]}>
            <div className="stats-tile stats-tile-xp">
              <span className="stats-tile-icon"><SparkIcon /></span>
              <span className="stats-tile-label">{t["stats.totalXp"]}</span>
              <strong>{formatNumber(stats.total_xp, locale)}</strong>
              <small>XP</small>
            </div>
            <div className="stats-tile">
              <span className="stats-tile-icon"><FlameIcon /></span>
              <span className="stats-tile-label">{t["stats.streak"]}</span>
              <strong>{formatNumber(stats.current_streak, locale)}</strong>
              <small>{t["stats.longest"]}: {formatNumber(stats.longest_streak, locale)}</small>
            </div>
            <div className="stats-tile">
              <span className="stats-tile-icon"><ChartIcon /></span>
              <span className="stats-tile-label">{t["stats.accuracy"]}</span>
              <strong>{formatPercent(stats.accuracy, locale)}</strong>
              <small>{formatNumber(stats.correct_answers, locale)}/{formatNumber(stats.total_answers, locale)}</small>
            </div>
            <div className="stats-tile">
              <span className="stats-tile-icon"><SparkIcon /></span>
              <span className="stats-tile-label">{t["stats.sessions"]}</span>
              <strong>{formatNumber(stats.completed_sessions, locale)}</strong>
              <small>{formatNumber(stats.quiz_count, locale)} {t["stats.quizzes"]}</small>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <p className="eyebrow">{t["stats.activity"]}</p>
                <h2 className="section-title">{t["dashboard.weekly"]}</h2>
              </div>
              <span className="section-note">{formatNumber(weekXp, locale)} XP</span>
            </div>
            <div className="chart-card">
              <div className="chart-grid" aria-hidden="true">
                <span /><span /><span /><span />
              </div>
              <div className="chart-bars">
                {stats.daily.map((day) => (
                  <div className="chart-bar-item" key={day.date}>
                    <span className="chart-value">{day.xp > 0 ? `+${formatNumber(day.xp, locale)}` : "·"}</span>
                    <div className="chart-track">
                      <span
                        className={`chart-bar${day.xp > 0 ? " has-xp" : ""}`}
                        style={{ height: `${day.xp === 0 ? 4 : Math.max(12, (day.xp / maxXp) * 100)}%` }}
                        title={`${day.date}: ${day.attempts} / ${day.xp} XP`}
                      />
                    </div>
                    <span className="chart-day">{weekday(day.date, locale)}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <p className="eyebrow">{t["stats.byQuiz"]}</p>
                <h2 className="section-title">{t["stats.quizzes"]}</h2>
              </div>
              <span className="section-count">{formatNumber(stats.quizzes.length, locale)}</span>
            </div>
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
                      <td><Link href={`/library/${quiz.quiz_id}`} className="table-link" dir="auto">{isolateLtr(quiz.title)}</Link></td>
                      <td className="num">{formatNumber(quiz.completed_attempts, locale)}</td>
                      <td className="num">{quiz.best_accuracy ? formatPercent(quiz.best_accuracy, locale) : "—"}</td>
                      <td className="num">{formatNumber(quiz.total_xp, locale)}</td>
                      <td className="num">{quiz.last_attempt_at ? formatDate(quiz.last_attempt_at, locale) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <p className="eyebrow">{t["stats.history"]}</p>
                <h2 className="section-title">{t["dashboard.recent"]}</h2>
              </div>
              <span className="section-count">{formatNumber(stats.completed_sessions, locale)}</span>
            </div>
            {history.attempts.length === 0 ? (
              <div className="mini-empty"><p>{t["stats.noSessions"]}</p></div>
            ) : (
              <ul className="activity-list">
                {history.attempts.map((item) => (
                  <li className="activity-item" key={item.attempt.id}>
                    <span className="activity-icon"><SparkIcon /></span>
                    <Link href={`/results/${item.attempt.id}`} className="activity-main" dir="auto">
                      <strong>{isolateLtr(item.quiz_title)}</strong>
                      <small>
                        {formatDate(item.attempt.completed_at ?? item.attempt.started_at, locale)} ·{" "}
                        {item.attempt.correct_count}/{item.attempt.total_questions} ·{" "}
                        {formatPercent(item.attempt.accuracy, locale)}
                      </small>
                    </Link>
                    <span className="activity-xp">+{formatNumber(item.attempt.xp_awarded, locale)} XP</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <details className="definitions">
            <summary>
              <span>{t["stats.definitions"]}</span>
              <span className="definitions-plus" aria-hidden="true">+</span>
            </summary>
            <dl>
              <div><dt>{t["stats.accuracy"]}</dt><dd>{t["stats.def.accuracy"]}</dd></div>
              <div><dt>{t["stats.sessions"]}</dt><dd>{t["stats.def.sessions"]}</dd></div>
              <div><dt>{t["stats.streak"]}</dt><dd>{t["stats.def.streak"]}</dd></div>
              <div><dt>{t["stats.totalXp"]}</dt><dd>{t["stats.def.xp"]}</dd></div>
            </dl>
          </details>
        </>
      )}
    </>
  );
}
