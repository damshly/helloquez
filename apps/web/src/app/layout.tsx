import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getLocale } from "@/lib/server-locale";
import { dirOf, htmlLang } from "@/lib/i18n";
import { I18nProvider } from "@/components/i18n-provider";

export const metadata: Metadata = {
  title: {
    default: "HelloQuez — turn practice into quests",
    template: "%s · HelloQuez",
  },
  description:
    "A bilingual learning app: import quizzes, practise one question at a time, and keep XP, streaks and history in one place.",
};

export const viewport: Viewport = {
  themeColor: "#f4f1e9",
  width: "device-width",
  initialScale: 1,
};

const themeScript = `(function(){try{var s=localStorage.getItem('helloquez-theme')||'system';var d=s==='dark'||(s==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.classList.toggle('light',s==='light');}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={htmlLang(locale)} dir={dirOf(locale)} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
