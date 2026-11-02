import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/api";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { GuestButton } from "@/components/guest-button";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { ArrowIcon, ImportIcon, SparkIcon, CompassIcon } from "@/components/icons";

export default async function LandingPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="landing">
      <div className="container">
        <header className="landing-nav">
          <Link href="/" className="brand">
            <span className="brand-mark">Q</span>
            <span>
              <span className="brand-name">HelloQuez</span>
              <span className="brand-tagline">{t["brand.tagline"]}</span>
            </span>
          </Link>
          <div className="row">
            <LocaleSwitch />
            <ThemeSwitch />
            <Link href="/sign-in" className="btn btn-secondary btn-sm">
              {t["landing.signin"]}
            </Link>
          </div>
        </header>

        <section className="landing-hero">
          <div>
            <p className="eyebrow">{t["landing.eyebrow"]}</p>
            <h1 className="display landing-title">{t["landing.title"]}</h1>
            <p className="landing-lede">{t["landing.description"]}</p>
            <div className="landing-actions">
              <GuestButton />
              <Link href="/sign-up" className="btn btn-secondary btn-lg">
                {t["landing.signup"]}
                <ArrowIcon />
              </Link>
            </div>
            <div className="landing-note">
              <span>{t["landing.available"]}</span>
              <span>{t["landing.sample"]}</span>
            </div>
          </div>

          <aside className="landing-aside">
            <p className="eyebrow">{t["play.inProgress"]}</p>
            <p className="display">{t["landing.feature2.title"]}</p>
            <div className="mini-question">
              <p className="eyebrow">Question 2 / 6</p>
              <p style={{ marginBlock: "0.45rem 0.7rem", fontWeight: 600 }}>
                A PostgreSQL transaction can be rolled back after a failed statement.
              </p>
              <div className="mini-option correct">
                <SparkIcon /> True
              </div>
              <div className="mini-option">False</div>
            </div>
          </aside>
        </section>

        <section className="feature-grid" aria-label={t["landing.eyebrow"]}>
          <article className="feature">
            <span className="feature-mark"><ImportIcon /></span>
            <h3>{t["landing.feature1.title"]}</h3>
            <p>{t["landing.feature1.body"]}</p>
          </article>
          <article className="feature">
            <span className="feature-mark"><CompassIcon /></span>
            <h3>{t["landing.feature2.title"]}</h3>
            <p>{t["landing.feature2.body"]}</p>
          </article>
          <article className="feature">
            <span className="feature-mark"><SparkIcon /></span>
            <h3>{t["landing.feature3.title"]}</h3>
            <p>{t["landing.feature3.body"]}</p>
          </article>
        </section>
      </div>
    </div>
  );
}
