import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/api";
import { getLocale } from "@/lib/server-locale";
import { formatNumber, formatPercent, optionLabel } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { GuestButton } from "@/components/guest-button";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { BrandMark } from "@/components/brand-mark";
import { ArrowIcon, CheckIcon, CloseIcon, FlameIcon, SparkIcon } from "@/components/icons";

export default async function LandingPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  const locale = await getLocale();
  const t = getDictionary(locale);
  const lines = t["landing.title"]
    .split(".")
    .map((line) => line.trim())
    .filter(Boolean);
  const year = new Date().getFullYear();

  const steps = [
    ["01", t["landing.how.step1.title"], t["landing.how.step1.body"]],
    ["02", t["landing.how.step2.title"], t["landing.how.step2.body"]],
    ["03", t["landing.how.step3.title"], t["landing.how.step3.body"]],
  ];

  const features = [
    [t["landing.feature1.title"], t["landing.feature1.body"], "code"],
    [t["landing.feature2.title"], t["landing.feature2.body"], "feedback"],
    [t["landing.feature3.title"], t["landing.feature3.body"], "stats"],
  ] as const;

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link href="/" className="landing-brand" aria-label="HelloQuez">
          <span className="landing-brand-mark"><BrandMark size={27} /></span>
          <span>HelloQuez</span>
        </Link>

        <nav className="landing-links" aria-label="Sections">
          <a href="#how">{t["landing.nav.how"]}</a>
          <a href="#features">{t["landing.nav.features"]}</a>
        </nav>

        <div className="landing-tools">
          <LocaleSwitch compact />
          <ThemeSwitch compact />
          <Link href="/sign-in" className="btn btn-secondary btn-sm">
            {t["landing.signin"]}
          </Link>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-badge">
              <span className="live-dot" aria-hidden="true" />
              {t["landing.sample"]}
            </span>
            <h1 className="hero-title">
              {lines.map((line, index) => (
                <span className={index === lines.length - 1 ? "is-accent" : ""} key={line}>
                  {line}.
                </span>
              ))}
            </h1>
            <p className="hero-lede">{t["landing.description"]}</p>
            <div className="hero-actions">
              <GuestButton className="btn btn-primary btn-lg" />
              <Link href="/sign-up" className="btn btn-secondary btn-lg">
                {t["landing.signup"]}
              </Link>
            </div>
            <p className="hero-note">{t["landing.noCard"]}</p>
            <ul className="hero-points">
              <li><span><CheckIcon /></span>{t["landing.heroPoint1"]}</li>
              <li><span><CheckIcon /></span>{t["landing.heroPoint2"]}</li>
              <li><span><CheckIcon /></span>{t["landing.heroPoint3"]}</li>
            </ul>
          </div>

          <div className="hero-preview-wrap" data-reveal>
            <div className="hero-preview" aria-label={t["landing.lessonLabel"]}>
              <div className="preview-head">
                <span className="preview-label"><span className="live-dot" />{t["landing.lessonLabel"]}</span>
                <span className="preview-count">{formatNumber(2, locale)} / {formatNumber(6, locale)}</span>
              </div>
              <div className="preview-progress" aria-hidden="true"><span /></div>
              <p className="preview-kicker">{t["landing.card.progress"]}</p>
              <h2 className="preview-question">{t["landing.card.question"]}</h2>
              <ul className="preview-options">
                <li><span className="preview-key">{optionLabel(0, locale)}</span>{t["landing.card.option1"]}</li>
                <li className="is-wrong"><span className="preview-key">{optionLabel(1, locale)}</span>{t["landing.card.option2"]}</li>
                <li className="is-correct">
                  <span className="preview-key"><CheckIcon /></span>
                  {t["landing.card.option3"]}
                </li>
                <li><span className="preview-key">{optionLabel(3, locale)}</span>{t["landing.card.option4"]}</li>
              </ul>
              <div className="preview-feedback">
                <span className="preview-feedback-icon"><CheckIcon /></span>
                <div>
                  <strong>{t["landing.feedbackLabel"]}</strong>
                  <p>{t["landing.card.explanation"]}</p>
                </div>
              </div>
              <div className="preview-path">
                <span className="preview-path-label">{t["landing.pathLabel"]}</span>
                <span className="preview-node is-done"><CheckIcon /></span>
                <span className="preview-line" />
                <span className="preview-node is-active"><BrandMark size={18} /></span>
                <span className="preview-line" />
                <span className="preview-node"><SparkIcon /></span>
              </div>
            </div>
            <span className="preview-float preview-float-xp"><SparkIcon /> +{formatNumber(35, locale)} XP</span>
            <span className="preview-float preview-float-streak"><FlameIcon /> {formatNumber(7, locale)}</span>
          </div>
        </section>

        <div className="landing-marquee" aria-hidden="true">
          <div className="landing-marquee-track">
            {t["landing.marquee"].split("·").map((item) => (
              <span key={item.trim()}>{item.trim()}</span>
            ))}
          </div>
        </div>

        <section className="landing-section how" id="how">
          <div className="landing-section-head">
            <div>
              <p className="eyebrow">01 / {t["landing.nav.how"]}</p>
              <h2>{t["landing.how.title"]}</h2>
            </div>
            <p className="landing-section-note">{t["landing.description"]}</p>
          </div>
          <ol className="step-list">
            {steps.map(([number, title, body]) => (
              <li className="step" key={number} data-reveal>
                <span className="step-number">{number}</span>
                <div className="step-copy">
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
                <span className="step-arrow" aria-hidden="true">↘</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-section features" id="features">
          <div className="landing-section-head">
            <div>
              <p className="eyebrow">02 / {t["landing.nav.features"]}</p>
              <h2>{t["landing.features.title"]}</h2>
            </div>
            <p className="landing-section-note">{t["landing.available"]}</p>
          </div>

          <div className="feature-list">
            {features.map(([title, body, visual], index) => (
              <article className={`feature-row${index % 2 === 1 ? " is-flipped" : ""}`} key={title} data-reveal>
                <div className="feature-copy">
                  <span className="feature-index">0{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
                <div className={`feature-visual feature-visual-${visual}`}>
                  {visual === "code" ? (
                    <div className="code-window">
                      <div className="code-window-bar">
                        <span /><span /><span />
                        <b>quiz.json</b>
                      </div>
                      <pre dir="ltr"><code>{`{
  `}<span className="syntax-key">&quot;title&quot;</span>{`: `}<span className="syntax-string">&quot;JavaScript basics&quot;</span>{`,
  `}<span className="syntax-key">&quot;schemaVersion&quot;</span>{`: `}<span className="syntax-num">1</span>{`,
  `}<span className="syntax-key">&quot;questions&quot;</span>{`: [
    { `}<span className="syntax-key">&quot;type&quot;</span>{`: `}<span className="syntax-string">&quot;multiple_choice&quot;</span>{` }
  ]
}`}</code></pre>
                      <span className="code-status"><CheckIcon /> {t["import.valid"]}</span>
                    </div>
                  ) : visual === "feedback" ? (
                    <div className="feedback-window">
                      <span className="window-label">{t["play.questionOf"].replace("{current}", formatNumber(2, locale)).replace("{total}", formatNumber(6, locale))}</span>
                      <h4>{t["landing.card.question"]}</h4>
                      <div className="feedback-option is-wrong"><CloseIcon />{t["landing.card.option2"]}</div>
                      <div className="feedback-option is-correct"><CheckIcon />{t["landing.card.option3"]}</div>
                      <div className="feedback-callout">
                        <strong>{t["play.correct"]}</strong>
                        <p>{t["landing.card.explanation"]}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="stats-window">
                      <div className="stats-window-head">
                        <span>{t["landing.statsLabel"]}</span>
                        <b><FlameIcon /> {formatNumber(7, locale)}</b>
                      </div>
                      <div className="stats-window-bars" aria-hidden="true">
                        {[38, 56, 44, 74, 62, 88, 96].map((height, index) => (
                          <span key={index} style={{ height: `${height}%` }} />
                        ))}
                      </div>
                      <div className="stats-window-foot">
                        <span><b>{formatNumber(1240, locale)}</b> XP</span>
                        <span><b>{formatPercent(0.92, locale)}</b> {t["stats.accuracy"]}</span>
                        <span><b>{formatNumber(18, locale)}</b> {t["common.sessions"]}</span>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="final-cta">
          <div className="final-cta-mark"><BrandMark size={58} /></div>
          <div>
            <p className="eyebrow">03 / {t["landing.signup"]}</p>
            <h2>{t["landing.title"]}</h2>
            <p>{t["landing.final.body"]}</p>
          </div>
          <div className="hero-actions">
            <GuestButton className="btn btn-invert btn-lg" />
            <Link href="/sign-up" className="btn btn-outline-invert btn-lg">
              {t["landing.signup"]} <ArrowIcon />
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <Link href="/" className="landing-brand" aria-label="HelloQuez">
          <span className="landing-brand-mark"><BrandMark size={22} /></span>
          <span>HelloQuez</span>
        </Link>
        <p>{t["landing.footer.rights"].replace("{year}", String(year))}</p>
        <span className="landing-footer-note">{t["landing.noCard"]}</span>
      </footer>
    </div>
  );
}
