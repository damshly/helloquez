import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/api";
import { getLocale } from "@/lib/server-locale";
import { formatNumber, formatPercent } from "@/lib/i18n";
import { getDictionary } from "@/lib/dictionary";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeSwitch } from "@/components/theme-switch";
import { BrandMark } from "@/components/brand-mark";
import { CheckIcon, SparkIcon } from "@/components/icons";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (user && !user.is_guest) redirect("/dashboard");
  const locale = await getLocale();
  const t = getDictionary(locale);
  const lines = t["landing.title"]
    .split(".")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="auth-wrap">
      <aside className="auth-side">
        <Link href="/" className="auth-brand" aria-label="HelloQuez">
          <span className="auth-brand-mark"><BrandMark size={27} /></span>
          <span>HelloQuez</span>
        </Link>

        <div className="auth-poster">
          <p className="auth-badge">{t["landing.available"]}</p>
          <h2>
            {lines.map((line, index) => (
              <span className={index === lines.length - 1 ? "is-accent" : ""} key={line}>{line}.</span>
            ))}
          </h2>
          <p>{t["landing.description"]}</p>

          <div className="auth-path" aria-hidden="true">
            <span className="auth-path-node is-done"><CheckIcon /></span>
            <span className="auth-path-line" />
            <span className="auth-path-node is-active"><BrandMark size={24} /></span>
            <span className="auth-path-line" />
            <span className="auth-path-node"><SparkIcon /></span>
          </div>
          <div className="auth-stats" aria-hidden="true">
            <span><b>+{formatNumber(70, locale)}</b> XP</span>
            <span><b>{formatNumber(3, locale)}</b> {t["common.days"]}</span>
            <span><b>{formatPercent(1, locale)}</b> {t["stats.accuracy"]}</span>
          </div>
        </div>

        <div className="auth-side-foot">
          <span>{t["landing.sample"]}</span>
          <span>English · العربية</span>
        </div>
      </aside>

      <section className="auth-panel">
        <div className="auth-tools">
          <LocaleSwitch compact />
          <ThemeSwitch compact />
        </div>
        <div className="auth-card">{children}</div>
        <p className="auth-legal">{t["brand.tagline"]}</p>
      </section>
    </div>
  );
}
