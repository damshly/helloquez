import Link from "next/link";
import type { CSSProperties } from "react";
import { getSessionUser, serverFetch } from "@/lib/api";
import type { Dashboard, QuizSummary } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatNumber, formatPercent, formatRelative } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { LearningPath } from "@/components/learning-path";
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

const DAILY_GOAL = 50;

function weekday(date: string, locale: "en" | "ar") {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    weekday: locale === "ar" ? "narrow" : "short",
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
  const featured = resumable ?? library.quizzes[0];
  const maxXp = Math.max(1, ...stats.daily.map((day) => day.xp));
  const todayXp = stats.daily[stats.daily.length - 1]?.xp ?? 0;
  const goalPct = Math.min(100, Math.round((todayXp / DAILY_GOAL) * 100));
  const today = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());
  const displayName = user.is_guest ? t["nav.guest"] : user.display_name || t["nav.member"];

  return (
    <>
      <header className="page-head dashboard-head">
        <div>
          <p className="eyebrow">
            <span className="live-dot" aria-hidden="true" />
            {today} · {t["dashboard.today"]}
          </p>
          <h1 className="page-title">
            {stats.completed_sessions === 0
              ? t["dashboard.title"]
              : t["dashboard.welcome"].replace("{name}", displayName)}
          </h1>
          <p className="page-lede">{t["dashboard.description"]}</p>
        </div>
        <div className="page-actions">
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
          <span className="empty-mascot"><ChartIcon /></span>
          <h2>{t["library.empty"]}</h2>
          <p>{t["library.emptyBody"]}</p>
          <Link href="/import" className="btn btn-primary">
            <ImportIcon /> {t["library.import"]}
          </Link>
        </div>
      ) : (
        <div className="dashboard-layout">
          <div className="dashboard-main">
            <LearningPath
              quizzes={library.quizzes}
              locale={locale}
              labels={{
                unit: t["dashboard.unit"],
                title: t["dashboard.unitTitle"],
                body: t["dashboard.pathBody"],
                start: t["library.start"],
                resume: t["library.resume"],
                completed: t["dashboard.completed"],
                questions: t["common.questions"],
                milestone: t["dashboard.milestone"],
                milestoneBody: t["dashboard.milestoneBody"],
                buddy: t["dashboard.buddy"],
              }}
            />

            <section className="dashboard-recent">
              <div className="section-head">
                <div>
                  <p className="eyebrow">{t["dashboard.keepGoing"]}</p>
                  <h2 className="section-title">{t["dashboard.recent"]}</h2>
                </div>
                <Link href="/stats" className="section-link">
                  {t["dashboard.seeStats"]}
                </Link>
              </div>
              {stats.recent.length === 0 ? (
                <div className="mini-empty">
                  <span className="mini-empty-icon"><SparkIcon /></span>
                  <p>{t["dashboard.noRecent"]}</p>
                  {featured ? (
                    <Link href={`/play/${featured.id}`} className="btn btn-primary btn-sm">
                      {resumable ? t["library.resume"] : t["library.start"]}
                    </Link>
                  ) : null}
                </div>
              ) : (
                <ul className="activity-list">
                  {stats.recent.slice(0, 4).map((entry) => (
                    <li className="activity-item" key={entry.attempt_id}>
                      <span className="activity-icon"><SparkIcon /></span>
                      <Link href={`/results/${entry.attempt_id}`} className="activity-main" dir="auto">
                        <strong>{isolateLtr(entry.quiz_title)}</strong>
                        <small>
                          {entry.correct_count}/{entry.total_questions} · {formatPercent(entry.accuracy, locale)} ·{" "}
                          {formatRelative(entry.completed_at, locale)}
                        </small>
                      </Link>
                      <span className="activity-xp">+{formatNumber(entry.xp_awarded, locale)} XP</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="dashboard-aside">
            <section className="goal-card" aria-labelledby="goal-title">
              <div className="goal-card-head">
                <div>
                  <p className="eyebrow">{t["dashboard.today"]}</p>
                  <h2 id="goal-title">{t["dashboard.goal"]}</h2>
                </div>
                <span className="goal-flame"><FlameIcon /></span>
              </div>
              <div
                className={`goal-ring${goalPct >= 100 ? " is-complete" : ""}`}
                style={{ "--goal-progress": `${goalPct * 3.6}deg` } as CSSProperties}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={DAILY_GOAL}
                aria-valuenow={Math.min(todayXp, DAILY_GOAL)}
                aria-label={t["dashboard.goal"]}
              >
                <div className="goal-ring-inner">
                  <strong>{formatNumber(todayXp, locale)}</strong>
                  <span dir="ltr">/ {formatNumber(DAILY_GOAL, locale)} XP</span>
                </div>
              </div>
              <p className="goal-copy">
                {goalPct >= 100
                  ? t["dashboard.goalDone"]
                  : t["dashboard.goalRemaining"].replace("{value}", formatNumber(Math.max(0, DAILY_GOAL - todayXp), locale))}
              </p>
              {featured ? (
                <Link href={`/play/${featured.id}`} className="btn btn-primary btn-block">
                  {resumable ? t["dashboard.resume"] : t["dashboard.start"]}
                  <ArrowIcon />
                </Link>
              ) : null}
            </section>

            <section className="week-card" aria-labelledby="week-title">
              <div className="week-card-head">
                <h2 id="week-title">{t["dashboard.weekly"]}</h2>
                <span>{formatNumber(stats.daily.reduce((sum, day) => sum + day.xp, 0), locale)} XP</span>
              </div>
              <div className="week-bars">
                {stats.daily.map((day) => (
                  <div className="week-bar-item" key={day.date}>
                    <div className="week-bar-track">
                      <span
                        className={`week-bar${day.xp > 0 ? " has-xp" : ""}`}
                        style={{ height: `${day.xp === 0 ? 7 : Math.max(16, (day.xp / maxXp) * 100)}%` }}
                        title={`${day.date}: ${day.xp} XP`}
                      />
                    </div>
                    <small>{weekday(day.date, locale)}</small>
                  </div>
                ))}
              </div>
            </section>

            <section className="snapshot-card" aria-labelledby="snapshot-title">
              <div className="week-card-head">
                <h2 id="snapshot-title">{t["dashboard.snapshot"]}</h2>
                <span>{t["common.today"]}</span>
              </div>
              <dl className="snapshot-grid">
                <div>
                  <dt>{t["stats.accuracy"]}</dt>
                  <dd>{formatPercent(stats.accuracy, locale)}</dd>
                </div>
                <div>
                  <dt>{t["stats.sessions"]}</dt>
                  <dd>{formatNumber(stats.completed_sessions, locale)}</dd>
                </div>
                <div>
                  <dt>{t["stats.quizzes"]}</dt>
                  <dd>{formatNumber(stats.quiz_count, locale)}</dd>
                </div>
                <div>
                  <dt>{t["stats.streak"]}</dt>
                  <dd>{formatNumber(stats.current_streak, locale)}</dd>
                </div>
              </dl>
              <Link href="/stats" className="section-link snapshot-link">
                {t["dashboard.seeStats"]} <ArrowIcon />
              </Link>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
