import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { QuizDesigner } from "@/components/quiz-designer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quiz designer" };

export default async function DesignPage() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["design.new"]}</p>
          <h1 className="display page-title">{t["design.title"]}</h1>
          <p className="page-lede">{t["design.description"]}</p>
        </div>
      </header>
      <QuizDesigner mode="new" />
    </>
  );
}
