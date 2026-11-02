export interface User {
  id: string;
  email?: string;
  is_guest: boolean;
  display_name: string;
  locale: "en" | "ar";
  timezone: string;
  created_at: string;
}

export interface QuizSummary {
  id: string;
  owner_id?: string;
  title: string;
  description: string;
  source: "system" | "import" | "designed";
  visibility: "system" | "private";
  question_count: number;
  completed_attempts: number;
  best_accuracy: number | null;
  total_xp: number;
  in_progress_attempt_id?: string;
  is_owner: boolean;
  updated_at: string;
}

export interface QuizOption {
  id: string;
  option_ref: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  source_id: string;
  position: number;
  type: "multiple_choice" | "true_false";
  prompt: string;
  explanation?: string;
  options: QuizOption[];
  correct_option_id?: string;
  correct_answer?: boolean;
}

export interface QuizDetail {
  quiz: QuizSummary;
  version_id: string;
  version: number;
  questions: QuizQuestion[];
}

export interface ImportIssue {
  path: string;
  code: string;
  message: string;
  hint?: string;
}

export interface ImportSummary {
  question_count: number;
  multiple_choice_count: number;
  true_false_count: number;
  option_count: number;
  questions_with_explanations: number;
}

export interface ImportResult {
  quiz_id: string;
  status: "imported" | "duplicate" | "updated";
  existing_quiz_id?: string;
  existing_title?: string;
  version: number;
}

export interface Feedback {
  question_id: string;
  is_correct: boolean;
  selected_option_id?: string;
  selected_option_text?: string;
  selected_answer?: boolean;
  correct_option_id?: string;
  correct_option_text?: string;
  correct_answer?: boolean;
  explanation?: string;
}

export interface AttemptView {
  id: string;
  quiz_id: string;
  quiz_version_id: string;
  status: "in_progress" | "completed" | "abandoned";
  total_questions: number;
  correct_count: number;
  accuracy: number;
  xp_awarded: number;
  started_at: string;
  completed_at?: string;
  bonus_label?: string;
}

export interface PlayerQuestion {
  id: string;
  position: number;
  type: "multiple_choice" | "true_false";
  prompt: string;
  options: { id: string; text: string }[];
}

export interface AttemptState {
  attempt: AttemptView;
  quiz_title: string;
  questions: PlayerQuestion[];
  answers: Feedback[];
}

export interface ReviewEntry {
  question_id: string;
  position: number;
  type: "multiple_choice" | "true_false";
  prompt: string;
  explanation?: string;
  is_correct: boolean;
  selected_option_id?: string;
  selected_option_text?: string;
  selected_answer?: boolean;
  correct_option_id?: string;
  correct_option_text?: string;
  correct_answer?: boolean;
}

export interface Review {
  attempt: AttemptView;
  quiz_title: string;
  entries: ReviewEntry[];
}

export interface HistoryItem {
  attempt: AttemptView;
  quiz_title: string;
}

export interface Daily {
  date: string;
  attempts: number;
  xp: number;
}

export interface Recent {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  correct_count: number;
  total_questions: number;
  accuracy: number;
  xp_awarded: number;
  completed_at: string;
}

export interface QuizBreakdown {
  quiz_id: string;
  title: string;
  completed_attempts: number;
  best_accuracy?: number;
  total_xp: number;
  last_attempt_at?: string;
}

export interface Dashboard {
  total_xp: number;
  quiz_count: number;
  completed_sessions: number;
  abandoned_sessions: number;
  total_answers: number;
  correct_answers: number;
  accuracy: number;
  average_attempt_accuracy: number;
  current_streak: number;
  longest_streak: number;
  last_active_at?: string;
  daily: Daily[];
  quizzes: QuizBreakdown[];
  recent: Recent[];
}
