import Link from "next/link";
import type { QuizSummary } from "@/lib/api-types";
import { formatNumber } from "@/lib/i18n";
import { isolateLtr } from "@/lib/bidi";
import { BrandMark } from "./brand-mark";
import { ArrowIcon, CheckIcon, SparkIcon } from "./icons";

export interface PathLabels {
  unit: string;
  title: string;
  body: string;
  start: string;
  resume: string;
  completed: string;
  questions: string;
  milestone: string;
  milestoneBody: string;
  buddy: string;
}

export function LearningPath({
  quizzes,
  labels,
  locale,
}: {
  quizzes: QuizSummary[];
  labels: PathLabels;
  locale: "en" | "ar";
}) {
  if (quizzes.length === 0) return null;

  const current =
    quizzes.find((quiz) => quiz.in_progress_attempt_id) ??
    quizzes.find((quiz) => quiz.completed_attempts === 0) ??
    quizzes[0];
  const visible = quizzes.slice(0, 5);
  if (current && !visible.some((quiz) => quiz.id === current.id)) {
    visible[visible.length - 1] = current;
  }

  return (
    <section className="learning-path" aria-labelledby="learning-path-title">
      <div className="path-head">
        <div>
          <p className="eyebrow">{labels.unit}</p>
          <h2 id="learning-path-title">{labels.title}</h2>
          <p>{labels.body}</p>
        </div>
        <div className="path-buddy">
          <span className="path-buddy-mark"><BrandMark size={30} /></span>
          <span>{labels.buddy}</span>
        </div>
      </div>

      <ol className="path-list">
        {visible.map((quiz, index) => {
          const active = quiz.id === current?.id;
          const done = quiz.completed_attempts > 0 && !quiz.in_progress_attempt_id;
          const action = quiz.in_progress_attempt_id
            ? labels.resume
            : done
              ? labels.completed
              : labels.start;
          const position = ["left", "center", "right", "center", "left"][index % 5];
          return (
            <li className={`path-step path-step-${position}${active ? " is-current" : ""}`} key={quiz.id}>
              <div className="path-node-wrap">
                <Link
                  href={`/play/${quiz.id}`}
                  className={`path-node${active ? " active" : ""}${done ? " done" : ""}`}
                  aria-label={`${action}: ${quiz.title}`}
                >
                  {active ? <BrandMark size={34} /> : done ? <CheckIcon /> : <SparkIcon />}
                </Link>
                <div className="path-bubble">
                  <strong dir="auto">{isolateLtr(quiz.title)}</strong>
                  <span>
                    {formatNumber(quiz.question_count, locale)} {labels.questions}
                  </span>
                  <span className={`path-action${active ? " active" : ""}`}>
                    {action}
                    {active ? <ArrowIcon /> : null}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
        <li className="path-step path-step-milestone">
          <div className="path-milestone">
            <span className="path-milestone-icon"><SparkIcon /></span>
            <span>
              <strong>{labels.milestone}</strong>
              <small>{labels.milestoneBody}</small>
            </span>
          </div>
        </li>
      </ol>
    </section>
  );
}
