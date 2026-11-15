import Link from "next/link";
import { getSessionUser, serverFetch } from "@/lib/api";
import type { HistoryItem } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatDate, formatNumber, formatPercent } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { AccountForm } from "@/components/account-form";
import { ArrowIcon, SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { attempts } = await serverFetch<{ attempts: HistoryItem[] }>("/v1/attempts?limit=20");
  const totalXp = attempts.reduce((sum, item) => sum + item.attempt.xp_awarded, 0);
  const displayName = user.is_guest ? t["nav.guest"] : user.display_name || user.email || t["nav.member"];

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.account"]}</p>
          <h1 className="page-title">{t["account.title"]}</h1>
          <p className="page-lede">{t["account.description"]}</p>
        </div>
        <div className="page-actions">
          <span className={`badge${user.is_guest ? "" : " accent"}`}>
            {user.is_guest ? t["nav.guest"] : t["nav.member"]}
          </span>
        </div>
      </header>

      <section className="profile-hero">
        <span className="profile-avatar">{displayName.slice(0, 1).toUpperCase()}</span>
        <div className="profile-main">
          <p className="eyebrow">{user.is_guest ? t["nav.guestKind"] : t["nav.member"]}</p>
          <h2 dir="auto">{displayName}</h2>
          <p dir="auto">
            {user.is_guest
              ? t["account.guestSince"].replace("{value}", formatDate(user.created_at, locale))
              : `${user.email} · ${t["account.memberSince"].replace("{value}", formatDate(user.created_at, locale))}`}
          </p>
        </div>
        <div className="profile-stats">
          <span><b>{formatNumber(attempts.length, locale)}</b>{t["common.sessions"]}</span>
          <span className="profile-xp"><b>{formatNumber(totalXp, locale)}</b>{t["common.xp"]}</span>
        </div>
      </section>

      {user.is_guest ? (
        <section className="upgrade-card">
          <span className="upgrade-icon"><SparkIcon /></span>
          <div>
            <h2>{t["account.guest"]}</h2>
            <p>{t["account.guestBody"]}</p>
          </div>
          <Link href="/sign-up" className="btn btn-primary">{t["account.create"]}</Link>
        </section>
      ) : null}

      <div className="account-grid">
        <section className="section account-settings">
          <div className="section-head">
            <div>
              <p className="eyebrow">{t["account.profile"]}</p>
              <h2 className="section-title">{t["account.settings"]}</h2>
            </div>
          </div>
          <AccountForm user={user} />
        </section>

        <section className="section account-history">
          <div className="section-head">
            <div>
              <p className="eyebrow">{t["common.sessions"]}</p>
              <h2 className="section-title">{t["account.sessions"]}</h2>
            </div>
            <span className="section-count">{formatNumber(attempts.length, locale)}</span>
          </div>
          {attempts.length === 0 ? (
            <div className="mini-empty">
              <p>{t["account.noSessions"]}</p>
              <Link href="/library" className="btn btn-primary btn-sm">
                {t["library.start"]} <ArrowIcon />
              </Link>
            </div>
          ) : (
            <ul className="activity-list">
              {attempts.map((item) => (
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
      </div>
    </>
  );
}
