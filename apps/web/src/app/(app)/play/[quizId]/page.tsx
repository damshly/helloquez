import { notFound } from "next/navigation";
import { ApiError, serverFetch } from "@/lib/api";
import type { AttemptState, QuizDetail } from "@/lib/api-types";
import { QuizPlayer } from "@/components/quiz-player";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  try {
    const detail = await serverFetch<QuizDetail>(`/v1/quizzes/${quizId}`);
    return { title: detail.quiz.title };
  } catch {
    return { title: "Lesson" };
  }
}

export default async function PlayPage({ params }: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await params;
  try {
    const state = await serverFetch<AttemptState>("/v1/attempts", {
      method: "POST",
      body: JSON.stringify({ quiz_id: quizId }),
    });
    return <QuizPlayer state={state} />;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
}
