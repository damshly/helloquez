import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { ImportWizard } from "@/components/import-wizard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import a quiz" };

export default async function ImportPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["nav.import"]}</p>
          <h1 className="display page-title">{t["import.title"]}</h1>
          <p className="page-lede">{t["import.description"]}</p>
        </div>
      </header>
      <ImportWizard />
    </>
  );
}
