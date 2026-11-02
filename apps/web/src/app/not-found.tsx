import Link from "next/link";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";

export default async function NotFound() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <div className="container" style={{ paddingBlock: "5rem", textAlign: "center" }}>
      <p className="eyebrow">404</p>
      <h1 className="display" style={{ fontSize: "3rem", marginBlock: "0.5rem" }}>{t["common.notFound"]}</h1>
      <p className="muted">{t["common.notFoundBody"]}</p>
      <Link href="/" className="btn btn-primary" style={{ marginBlockStart: "1.2rem" }}>{t["common.home"]}</Link>
    </div>
  );
}
