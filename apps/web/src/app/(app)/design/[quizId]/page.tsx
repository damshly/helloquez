import { notFound } from "next/navigation";
import { ApiError, serverFetch } from "@/lib/api";
import type { QuizDetail } from "@/lib/api-types";
import { getLocale } from "@/lib/server-locale";
import { getDictionary } from "@/lib/dictionary";
import { QuizDesigner, type DraftQuiz } from "@/components/quiz-designer";

export const dynamic = "force-dynamic";

export default async function EditQuizPage({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  const locale = await getLocale();
  const t = getDictionary(locale);

  let detail: QuizDetail;
  try {
    detail = await serverFetch<QuizDetail>(`/v1/quizzes/${quizId}?include=answers`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }

  const initial: DraftQuiz = {
    title: detail.quiz.title,
    description: detail.quiz.description,
    questions: detail.questions.map((question) => ({
      id: question.source_id,
      type: question.type,
      prompt: question.prompt,
      explanation: question.explanation ?? "",
      options: question.options.map((option) => ({ id: option.option_ref, text: option.text })),
      correctOptionId: question.correct_option_id ?? "",
      correctAnswer: question.correct_answer ?? true,
    })),
  };

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">{t["design.editing"]}</p>
          <h1 className="display page-title">{t["design.title"]}</h1>
          <p className="page-lede">{t["design.description"]}</p>
        </div>
      </header>
      <QuizDesigner mode="edit" quizId={detail.quiz.id} initial={initial} />
    </>
  );
}
