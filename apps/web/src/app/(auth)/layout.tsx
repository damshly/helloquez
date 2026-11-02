import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/api";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { LocaleSwitch } from "@/components/locale-switch";
import { ThemeSwitch } from "@/components/theme-switch";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (user && !user.is_guest) redirect("/dashboard");
  const locale = await getLocale();
  const t = getDictionary(locale);

  return (
    <div className="auth-wrap">
      <aside className="auth-side">
        <Link href="/" className="brand" style={{ color: "#f6f3e9" }}>
          <span className="brand-mark" style={{ background: "#f6f3e9", color: "#10201d" }}>Q</span>
          <span>
            <span className="brand-name">HelloQuez</span>
            <span className="brand-tagline" style={{ color: "rgba(246,243,233,.55)" }}>{t["brand.tagline"]}</span>
          </span>
        </Link>
        <div>
          <p className="eyebrow">{t["landing.eyebrow"]}</p>
          <p className="display">{t["landing.title"]}</p>
          <p>{t["landing.description"]}</p>
        </div>
        <p className="eyebrow">{t["landing.available"]}</p>
      </aside>
      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginBlockEnd: "1rem" }}>
            <LocaleSwitch compact />
            <ThemeSwitch compact />
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
