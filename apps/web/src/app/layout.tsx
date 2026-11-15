import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { JetBrains_Mono, Noto_Kufi_Arabic, Nunito } from "next/font/google";
import "./globals.css";
import { getLocale } from "@/lib/server-locale";
import { dirOf, htmlLang } from "@/lib/i18n";
import { I18nProvider } from "@/components/i18n-provider";

const nunito = Nunito({
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
  variable: "--font-nunito",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

const kufi = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "700", "900"],
  variable: "--font-kufi",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HelloQuez — practice. answer. level up.",
    template: "%s · HelloQuez",
  },
  description:
    "Import or build a quiz, practise one question at a time, and keep the XP. A bilingual learning app in English and Arabic.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#050505" },
  ],
  width: "device-width",
  initialScale: 1,
};

const themeScript = `(function(){try{var s=localStorage.getItem('helloquez-theme')||'system';var d=s==='dark'||(s==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.classList.toggle('light',s==='light');document.documentElement.classList.add('reveal-ready');}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={htmlLang(locale)}
      dir={dirOf(locale)}
      data-scroll-behavior="smooth"
      className={`${nunito.variable} ${mono.variable} ${kufi.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Script id="helloquez-theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
