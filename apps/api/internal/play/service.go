package play

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/internal/domain"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/quizzes"
	"helloquez/api/internal/store"
)

type OptionView struct {
	ID   uuid.UUID `json:"id"`
	Text string    `json:"text"`
}

type QuestionView struct {
	ID       uuid.UUID    `json:"id"`
	Position int32        `json:"position"`
	Type     string       `json:"type"`
	Prompt   string       `json:"prompt"`
	Options  []OptionView `json:"options"`
}

type Feedback struct {
	QuestionID         uuid.UUID  `json:"question_id"`
	IsCorrect          bool       `json:"is_correct"`
	SelectedOptionID   *uuid.UUID `json:"selected_option_id,omitempty"`
	SelectedOptionText *string    `json:"selected_option_text,omitempty"`
	SelectedAnswer     *bool      `json:"selected_answer,omitempty"`
	CorrectOptionID    *uuid.UUID `json:"correct_option_id,omitempty"`
	CorrectOptionText  *string    `json:"correct_option_text,omitempty"`
	CorrectAnswer      *bool      `json:"correct_answer,omitempty"`
	Explanation        *string    `json:"explanation,omitempty"`
}

type AttemptView struct {
	ID             uuid.UUID  `json:"id"`
	QuizID         uuid.UUID  `json:"quiz_id"`
	QuizVersionID  uuid.UUID  `json:"quiz_version_id"`
	Status         string     `json:"status"`
	TotalQuestions int32      `json:"total_questions"`
	CorrectCount   int32      `json:"correct_count"`
	Accuracy       float64    `json:"accuracy"`
	XPAwarded      int32      `json:"xp_awarded"`
	StartedAt      time.Time  `json:"started_at"`
	CompletedAt    *time.Time `json:"completed_at,omitempty"`
	BonusLabel     string     `json:"bonus_label,omitempty"`
}

type State struct {
	Attempt   AttemptView    `json:"attempt"`
	QuizTitle string         `json:"quiz_title"`
	Questions []QuestionView `json:"questions"`
	Answers   []Feedback     `json:"answers"`
}

type ReviewEntry struct {
	QuestionID         uuid.UUID  `json:"question_id"`
	Position           int32      `json:"position"`
	Type               string     `json:"type"`
	Prompt             string     `json:"prompt"`
	Explanation        *string    `json:"explanation,omitempty"`
	IsCorrect          bool       `json:"is_correct"`
	SelectedOptionID   *uuid.UUID `json:"selected_option_id,omitempty"`
	SelectedOptionText *string    `json:"selected_option_text,omitempty"`
	SelectedAnswer     *bool      `json:"selected_answer,omitempty"`
	CorrectOptionID    *uuid.UUID `json:"correct_option_id,omitempty"`
	CorrectOptionText  *string    `json:"correct_option_text,omitempty"`
	CorrectAnswer      *bool      `json:"correct_answer,omitempty"`
}

type Review struct {
	Attempt   AttemptView   `json:"attempt"`
	QuizTitle string        `json:"quiz_title"`
	Entries   []ReviewEntry `json:"entries"`
}

type HistoryItem struct {
	Attempt   AttemptView `json:"attempt"`
	QuizTitle string      `json:"quiz_title"`
}

type Service struct {
	pool    *pgxpool.Pool
	q       *store.Queries
	quizzes *quizzes.Service
}

func NewService(pool *pgxpool.Pool, quizService *quizzes.Service) *Service {
	return &Service{pool: pool, q: store.New(pool), quizzes: quizService}
}

type StartInput struct {
	UserID          uuid.UUID
	QuizID          uuid.UUID
	ClientAttemptID *uuid.UUID
	ClientCreatedAt *time.Time
}

func (s *Service) Start(ctx context.Context, input StartInput) (State, error) {
	detail, err := s.quizzes.Get(ctx, input.UserID, input.QuizID, false)
	if err != nil {
		return State{}, err
	}

	if input.ClientAttemptID != nil {
		existing, getErr := s.q.GetAttempt(ctx, *input.ClientAttemptID)
		if getErr == nil {
			if existing.UserID != input.UserID || existing.QuizID != input.QuizID {
				return State{}, platform.Conflict("attempt_id_conflict", "That attempt id belongs to another session.")
			}
			return s.stateFromAttempt(ctx, existing)
		}
		if !errors.Is(getErr, pgx.ErrNoRows) {
			return State{}, getErr
		}
	}

	open, err := s.q.GetOpenAttempt(ctx, store.GetOpenAttemptParams{UserID: input.UserID, QuizID: input.QuizID})
	if err == nil {
		return s.stateFromAttempt(ctx, open)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return State{}, err
	}

	attemptID := uuid.New()
	if input.ClientAttemptID != nil {
		attemptID = *input.ClientAttemptID
	}
	clientCreatedAt := pgtype.Timestamptz{}
	if input.ClientCreatedAt != nil {
		clientCreatedAt = platform.Timestamptz(input.ClientCreatedAt)
	}
	created, err := s.q.CreateAttempt(ctx, store.CreateAttemptParams{
		ID:              attemptID,
		UserID:          input.UserID,
		QuizID:          input.QuizID,
		QuizVersionID:   detail.VersionID,
		TotalQuestions:  int32(len(detail.Questions)),
		ClientCreatedAt: clientCreatedAt,
	})
	if err != nil {
		if isUniqueViolation(err) {
			open, openErr := s.q.GetOpenAttempt(ctx, store.GetOpenAttemptParams{UserID: input.UserID, QuizID: input.QuizID})
			if openErr == nil {
				return s.stateFromAttempt(ctx, open)
			}
		}
		return State{}, err
	}
	return s.stateFromAttempt(ctx, created)
}

func (s *Service) GetState(ctx context.Context, userID, attemptID uuid.UUID) (State, error) {
	attempt, err := s.q.GetAttempt(ctx, attemptID)
	if err != nil {
		return State{}, platform.NotFound("Attempt not found.")
	}
	if attempt.UserID != userID {
		return State{}, platform.NotFound("Attempt not found.")
	}
	return s.stateFromAttempt(ctx, attempt)
}

func (s *Service) SubmitAnswer(ctx context.Context, userID, attemptID, questionID uuid.UUID, optionID *uuid.UUID, answer *bool) (Feedback, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return Feedback{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	attempt, err := q.LockAttempt(ctx, attemptID)
	if err != nil {
		return Feedback{}, platform.NotFound("Attempt not found.")
	}
	if attempt.UserID != userID {
		return Feedback{}, platform.NotFound("Attempt not found.")
	}
	if attempt.Status != domain.AttemptInProgress {
		return Feedback{}, platform.Conflict("attempt_finished", "This attempt is already finished.")
	}

	question, err := q.GetQuestion(ctx, questionID)
	if err != nil || question.QuizVersionID != attempt.QuizVersionID {
		return Feedback{}, platform.BadRequest("invalid_question", "That question is not part of this attempt.")
	}
	options, err := q.ListOptionsForQuestion(ctx, question.ID)
	if err != nil {
		return Feedback{}, err
	}

	var selectedOptionID pgtype.UUID
	var selectedAnswer *bool
	isCorrect := false

	if question.Type == string(domain.QuestionMultipleChoice) {
		if optionID == nil {
			return Feedback{}, platform.BadRequest("invalid_selection", "Choose one of the offered options.")
		}
		var matched *store.QuizOption
		for i := range options {
			if options[i].ID == *optionID {
				matched = &options[i]
				break
			}
		}
		if matched == nil {
			return Feedback{}, platform.BadRequest("invalid_selection", "Choose one of the offered options.")
		}
		selectedOptionID = pgtype.UUID{Bytes: matched.ID, Valid: true}
		isCorrect = matched.IsCorrect
	} else {
		if answer == nil {
			return Feedback{}, platform.BadRequest("invalid_selection", "Choose either true or false.")
		}
		selectedAnswer = answer
		isCorrect = question.CorrectAnswer != nil && *question.CorrectAnswer == *answer
	}

	stored, err := q.SubmitAnswer(ctx, store.SubmitAnswerParams{
		AttemptID:        attemptID,
		QuestionID:       questionID,
		SelectedOptionID: selectedOptionID,
		SelectedAnswer:   selectedAnswer,
		IsCorrect:        isCorrect,
		ClientAnsweredAt: pgtype.Timestamptz{},
	})
	if errors.Is(err, pgx.ErrNoRows) {
		stored, err = q.GetAnswer(ctx, store.GetAnswerParams{AttemptID: attemptID, QuestionID: questionID})
	}
	if err != nil {
		return Feedback{}, err
	}
	if stored.QuestionID == questionID {
		_ = q.UpdateAttemptActivity(ctx, attemptID)
	}
	if err := tx.Commit(ctx); err != nil {
		return Feedback{}, err
	}
	return feedbackFor(question, options, stored), nil
}

func (s *Service) Complete(ctx context.Context, userID, attemptID uuid.UUID) (AttemptView, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return AttemptView{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	attempt, err := q.LockAttempt(ctx, attemptID)
	if err != nil {
		return AttemptView{}, platform.NotFound("Attempt not found.")
	}
	if attempt.UserID != userID {
		return AttemptView{}, platform.NotFound("Attempt not found.")
	}
	if attempt.Status == domain.AttemptCompleted {
		return attemptView(attempt), nil
	}
	if attempt.Status != domain.AttemptInProgress {
		return AttemptView{}, platform.Conflict("attempt_abandoned", "This attempt was abandoned.")
	}

	answered, err := q.CountAnswers(ctx, attemptID)
	if err != nil {
		return AttemptView{}, err
	}
	if answered < int64(attempt.TotalQuestions) {
		return AttemptView{}, platform.Conflict("attempt_incomplete", "Answer every question before finishing.")
	}
	correct, err := q.CountCorrectAnswers(ctx, attemptID)
	if err != nil {
		return AttemptView{}, err
	}

	user, err := q.GetUserByID(ctx, userID)
	if err != nil {
		return AttemptView{}, err
	}
	loc, err := time.LoadLocation(user.Timezone)
	if err != nil {
		loc = time.UTC
	}
	now := time.Now().In(loc)
	localDate, _ := time.Parse("2006-01-02", now.Format("2006-01-02"))
	accuracy := domain.CalculateAccuracy(int(correct), int(attempt.TotalQuestions))
	xp := domain.CalculateXP(int(correct), int(attempt.TotalQuestions))

	completed, err := q.CompleteAttempt(ctx, store.CompleteAttemptParams{
		ID:                attemptID,
		CorrectCount:      int32(correct),
		Accuracy:          accuracy,
		XpAwarded:         int32(xp),
		Column5:           platform.PgDate(localDate),
		ClientCompletedAt: pgtype.Timestamptz{},
	})
	if errors.Is(err, pgx.ErrNoRows) {
		current, getErr := q.GetAttempt(ctx, attemptID)
		if getErr != nil {
			return AttemptView{}, getErr
		}
		return attemptView(current), nil
	}
	if err != nil {
		return AttemptView{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return AttemptView{}, err
	}
	return attemptView(completed), nil
}

func (s *Service) Abandon(ctx context.Context, userID, attemptID uuid.UUID) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	attempt, err := q.LockAttempt(ctx, attemptID)
	if err != nil {
		return platform.NotFound("Attempt not found.")
	}
	if attempt.UserID != userID {
		return platform.NotFound("Attempt not found.")
	}
	switch attempt.Status {
	case domain.AttemptAbandoned:
		return nil
	case domain.AttemptCompleted:
		return platform.Conflict("attempt_completed", "A completed attempt cannot be abandoned.")
	}
	if err := q.DeleteAttemptAnswers(ctx, attemptID); err != nil {
		return err
	}
	if err := q.AbandonAttempt(ctx, attemptID); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Service) Review(ctx context.Context, userID, attemptID uuid.UUID) (Review, error) {
	attempt, err := s.q.GetAttempt(ctx, attemptID)
	if err != nil || attempt.UserID != userID {
		return Review{}, platform.NotFound("Attempt not found.")
	}
	if attempt.Status != domain.AttemptCompleted {
		return Review{}, platform.Conflict("attempt_not_completed", "Finish the attempt before reviewing it.")
	}
	state, err := s.stateFromAttempt(ctx, attempt)
	if err != nil {
		return Review{}, err
	}
	content, ordered, err := s.getContent(ctx, s.q, attempt.QuizVersionID)
	if err != nil {
		return Review{}, err
	}
	_ = content
	answers, err := s.q.ListAnswers(ctx, attemptID)
	if err != nil {
		return Review{}, err
	}
	answersByQuestion := make(map[uuid.UUID]store.AttemptAnswer, len(answers))
	for _, answer := range answers {
		answersByQuestion[answer.QuestionID] = answer
	}
	entries := make([]ReviewEntry, 0, len(ordered))
	for _, item := range ordered {
		answer, ok := answersByQuestion[item.question.ID]
		if !ok {
			continue
		}
		feedback := feedbackFor(item.question, item.options, answer)
		entries = append(entries, ReviewEntry{
			QuestionID:         item.question.ID,
			Position:           item.question.Position,
			Type:               item.question.Type,
			Prompt:             item.question.Prompt,
			Explanation:        item.question.Explanation,
			IsCorrect:          feedback.IsCorrect,
			SelectedOptionID:   feedback.SelectedOptionID,
			SelectedOptionText: feedback.SelectedOptionText,
			SelectedAnswer:     feedback.SelectedAnswer,
			CorrectOptionID:    feedback.CorrectOptionID,
			CorrectOptionText:  feedback.CorrectOptionText,
			CorrectAnswer:      feedback.CorrectAnswer,
		})
	}
	return Review{Attempt: state.Attempt, QuizTitle: state.QuizTitle, Entries: entries}, nil
}

func (s *Service) History(ctx context.Context, userID uuid.UUID, limit int32) ([]HistoryItem, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	rows, err := s.q.ListCompletedAttemptsForUser(ctx, store.ListCompletedAttemptsForUserParams{UserID: userID, Limit: limit})
	if err != nil {
		return nil, err
	}
	items := make([]HistoryItem, 0, len(rows))
	for _, row := range rows {
		attempt := store.Attempt{
			ID: row.ID, UserID: row.UserID, QuizID: row.QuizID, QuizVersionID: row.QuizVersionID,
			Status: row.Status, TotalQuestions: row.TotalQuestions, CorrectCount: row.CorrectCount,
			Accuracy: row.Accuracy, XpAwarded: row.XpAwarded, StartedAt: row.StartedAt,
			CompletedAt: row.CompletedAt, CompletedLocalDate: row.CompletedLocalDate,
			LastActivityAt: row.LastActivityAt, ClientCreatedAt: row.ClientCreatedAt,
			ClientCompletedAt: row.ClientCompletedAt,
		}
		items = append(items, HistoryItem{Attempt: attemptView(attempt), QuizTitle: row.QuizTitle})
	}
	return items, nil
}

type questionContent struct {
	question store.Question
	options  []store.QuizOption
}

func (s *Service) getContent(ctx context.Context, q *store.Queries, versionID uuid.UUID) (map[uuid.UUID]questionContent, []questionContent, error) {
	questions, err := q.ListQuestionsForVersion(ctx, versionID)
	if err != nil {
		return nil, nil, err
	}
	options, err := q.ListOptionsForVersion(ctx, versionID)
	if err != nil {
		return nil, nil, err
	}
	optionsByQuestion := make(map[uuid.UUID][]store.QuizOption)
	for _, option := range options {
		optionsByQuestion[option.QuestionID] = append(optionsByQuestion[option.QuestionID], option)
	}
	byID := make(map[uuid.UUID]questionContent, len(questions))
	ordered := make([]questionContent, 0, len(questions))
	for _, question := range questions {
		item := questionContent{question: question, options: optionsByQuestion[question.ID]}
		byID[question.ID] = item
		ordered = append(ordered, item)
	}
	return byID, ordered, nil
}

func (s *Service) stateFromAttempt(ctx context.Context, attempt store.Attempt) (State, error) {
	title, err := s.q.GetQuizTitle(ctx, attempt.QuizID)
	if err != nil {
		title = "Quiz"
	}
	_, ordered, err := s.getContent(ctx, s.q, attempt.QuizVersionID)
	if err != nil {
		return State{}, err
	}
	questions := make([]QuestionView, 0, len(ordered))
	for _, item := range ordered {
		view := QuestionView{
			ID: item.question.ID, Position: item.question.Position,
			Type: item.question.Type, Prompt: item.question.Prompt,
			Options: make([]OptionView, 0, len(item.options)),
		}
		for _, option := range item.options {
			view.Options = append(view.Options, OptionView{ID: option.ID, Text: option.Text})
		}
		questions = append(questions, view)
	}
	answers, err := s.q.ListAnswers(ctx, attempt.ID)
	if err != nil {
		return State{}, err
	}
	byID := make(map[uuid.UUID]questionContent, len(ordered))
	for _, item := range ordered {
		byID[item.question.ID] = item
	}
	feedback := make([]Feedback, 0, len(answers))
	for _, answer := range answers {
		item, ok := byID[answer.QuestionID]
		if !ok {
			continue
		}
		feedback = append(feedback, feedbackFor(item.question, item.options, answer))
	}
	return State{Attempt: attemptView(attempt), QuizTitle: title, Questions: questions, Answers: feedback}, nil
}

func feedbackFor(question store.Question, options []store.QuizOption, answer store.AttemptAnswer) Feedback {
	result := Feedback{
		QuestionID:  question.ID,
		IsCorrect:   answer.IsCorrect,
		Explanation: question.Explanation,
	}
	if question.Type == string(domain.QuestionMultipleChoice) {
		selected := platform.UUIDPtr(answer.SelectedOptionID)
		result.SelectedOptionID = selected
		for i := range options {
			option := options[i]
			if selected != nil && option.ID == *selected {
				text := option.Text
				result.SelectedOptionText = &text
			}
			if option.IsCorrect {
				id := option.ID
				text := option.Text
				result.CorrectOptionID = &id
				result.CorrectOptionText = &text
			}
		}
	} else {
		result.SelectedAnswer = answer.SelectedAnswer
		result.CorrectAnswer = question.CorrectAnswer
	}
	return result
}

func attemptView(attempt store.Attempt) AttemptView {
	return AttemptView{
		ID:             attempt.ID,
		QuizID:         attempt.QuizID,
		QuizVersionID:  attempt.QuizVersionID,
		Status:         attempt.Status,
		TotalQuestions: attempt.TotalQuestions,
		CorrectCount:   attempt.CorrectCount,
		Accuracy:       attempt.Accuracy,
		XPAwarded:      attempt.XpAwarded,
		StartedAt:      platform.TimeValue(attempt.StartedAt),
		CompletedAt:    platform.TimePtr(attempt.CompletedAt),
		BonusLabel:     domain.BonusTierLabel(int(attempt.CorrectCount), int(attempt.TotalQuestions)),
	}
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func (s *Service) String() string {
	return fmt.Sprintf("play service (%s)", strings.TrimSpace("ready"))
}
