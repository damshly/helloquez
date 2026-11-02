import Link from "next/link";
import { getSessionUser, serverFetch } from "@/lib/api";
import type { HistoryItem } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { formatDate, formatPercent } from "@/lib/i18n";
import { AccountForm } from "@/components/account-form";
import { SparkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { attempts } = await serverFetch<{ attempts: HistoryItem[] }>("/v1/attempts?limit=20");

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.account"]}</p>
          <h1 className="display page-title">{t["account.title"]}</h1>
          <p className="page-lede">{t["account.description"]}</p>
        </div>
        <div className="page-actions">
          <span className="badge">{user.is_guest ? t["nav.guest"] : t["nav.member"]}</span>
        </div>
      </header>

      {user.is_guest ? (
        <section className="panel" style={{ borderColor: "var(--accent)", background: "var(--accent-tint)" }}>
          <h2 className="section-title">{t["account.guest"]}</h2>
          <p className="small muted" style={{ marginBlock: "0.4rem 0.8rem" }}>{t["account.guestBody"]}</p>
          <Link href="/sign-up" className="btn btn-primary">{t["account.create"]}</Link>
        </section>
      ) : null}

      <div style={{ marginBlockStart: user.is_guest ? "1.2rem" : 0 }}>
        <AccountForm user={user} />
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">{t["account.sessions"]}</h2>
          <span className="mono small muted">
            {user.is_guest
              ? t["account.guestSince"].replace("{value}", formatDate(user.created_at, locale))
              : t["account.memberSince"].replace("{value}", formatDate(user.created_at, locale))}
          </span>
        </div>
        {attempts.length === 0 ? (
          <p className="panel muted small">{t["account.noSessions"]}</p>
        ) : (
          <ul className="list">
            {attempts.map((item) => (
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
    </>
  );
}
