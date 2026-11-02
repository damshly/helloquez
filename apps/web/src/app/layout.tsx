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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={htmlLang(locale)} dir={dirOf(locale)}>
      <body>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
