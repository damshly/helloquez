import Link from "next/link";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { BrandMark } from "@/components/brand-mark";

export default async function NotFound() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <div className="status-page">
      <span className="empty-mascot"><BrandMark size={42} /></span>
      <p className="eyebrow">404</p>
      <h1>{t["common.notFound"]}</h1>
      <p>{t["common.notFoundBody"]}</p>
      <Link href="/" className="btn btn-primary">{t["common.home"]}</Link>
    </div>
  );
}
