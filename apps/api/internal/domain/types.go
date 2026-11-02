package domain

type QuestionType string

const (
	QuestionMultipleChoice QuestionType = "multiple_choice"
	QuestionTrueFalse      QuestionType = "true_false"
)

const (
	AttemptInProgress = "in_progress"
	AttemptCompleted  = "completed"
	AttemptAbandoned  = "abandoned"
)

type ValidatedOption struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

type ValidatedQuestion struct {
	ID              string            `json:"id"`
	Type            QuestionType      `json:"type"`
	Prompt          string            `json:"prompt"`
	Explanation     *string           `json:"explanation"`
	Options         []ValidatedOption `json:"options"`
	CorrectOptionID *string           `json:"correctOptionId"`
	CorrectAnswer   *bool             `json:"correctAnswer"`
}

type ValidatedQuiz struct {
	SchemaVersion int                 `json:"schemaVersion"`
	Title         string              `json:"title"`
	Description   string              `json:"description"`
	Questions     []ValidatedQuestion `json:"questions"`
}

type QuizSummary struct {
	QuestionCount        int `json:"question_count"`
	MultipleChoiceCount  int `json:"multiple_choice_count"`
	TrueFalseCount       int `json:"true_false_count"`
	OptionCount          int `json:"option_count"`
	QuestionsWithExplain int `json:"questions_with_explanations"`
}
