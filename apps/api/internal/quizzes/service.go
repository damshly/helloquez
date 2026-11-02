package quizzes

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/internal/domain"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/store"
)

type Option struct {
	ID        uuid.UUID `json:"id"`
	OptionRef string    `json:"option_ref"`
	Text      string    `json:"text"`
}

type Question struct {
	ID              uuid.UUID `json:"id"`
	SourceID        string    `json:"source_id"`
	Position        int32     `json:"position"`
	Type            string    `json:"type"`
	Prompt          string    `json:"prompt"`
	Explanation     *string   `json:"explanation,omitempty"`
	Options         []Option  `json:"options"`
	CorrectOptionID *string   `json:"correct_option_id,omitempty"`
	CorrectAnswer   *bool     `json:"correct_answer,omitempty"`
}

type Summary struct {
	ID                  uuid.UUID  `json:"id"`
	OwnerID             *uuid.UUID `json:"owner_id,omitempty"`
	Title               string     `json:"title"`
	Description         string     `json:"description"`
	Source              string     `json:"source"`
	Visibility          string     `json:"visibility"`
	QuestionCount       int64      `json:"question_count"`
	CompletedAttempts   int64      `json:"completed_attempts"`
	BestAccuracy        *float64   `json:"best_accuracy"`
	TotalXP             int64      `json:"total_xp"`
	InProgressAttemptID *uuid.UUID `json:"in_progress_attempt_id,omitempty"`
	IsOwner             bool       `json:"is_owner"`
	UpdatedAt           time.Time  `json:"updated_at"`
}

type Detail struct {
	Quiz      Summary    `json:"quiz"`
	VersionID uuid.UUID  `json:"version_id"`
	Version   int32      `json:"version"`
	Questions []Question `json:"questions"`
}

type ImportResult struct {
	QuizID         uuid.UUID  `json:"quiz_id"`
	Status         string     `json:"status"`
	ExistingQuizID *uuid.UUID `json:"existing_quiz_id,omitempty"`
	ExistingTitle  string     `json:"existing_title,omitempty"`
	Version        int32      `json:"version"`
}

type Service struct {
	pool *pgxpool.Pool
	q    *store.Queries
}

func NewService(pool *pgxpool.Pool) *Service {
	return &Service{pool: pool, q: store.New(pool)}
}

func (s *Service) List(ctx context.Context, userID uuid.UUID) ([]Summary, error) {
	rows, err := s.q.ListVisibleQuizzes(ctx, userID)
	if err != nil {
		return nil, err
	}
	result := make([]Summary, 0, len(rows))
	for _, row := range rows {
		ownerID := platform.UUIDPtr(row.OwnerID)
		item := Summary{
			ID:                row.ID,
			OwnerID:           ownerID,
			Title:             row.Title,
			Description:       row.Description,
			Source:            row.Source,
			Visibility:        row.Visibility,
			QuestionCount:     row.QuestionCount,
			CompletedAttempts: row.CompletedAttempts,
			TotalXP:           row.TotalXp,
			IsOwner:           ownerID != nil && *ownerID == userID,
			UpdatedAt:         platform.TimeValue(row.UpdatedAt),
		}
		if row.CompletedAttempts > 0 {
			accuracy := row.BestAccuracy
			item.BestAccuracy = &accuracy
		}
		if row.InProgressAttemptID != uuid.Nil {
			id := row.InProgressAttemptID
			item.InProgressAttemptID = &id
		}
		result = append(result, item)
	}
	return result, nil
}

func (s *Service) Get(ctx context.Context, userID, quizID uuid.UUID, includeAnswers bool) (Detail, error) {
	quiz, err := s.q.GetQuizForUser(ctx, store.GetQuizForUserParams{ID: quizID, OwnerID: platform.PgUUID(&userID)})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return Detail{}, platform.NotFound("Quiz not found.")
		}
		return Detail{}, err
	}
	version, err := s.q.GetLatestQuizVersion(ctx, quizID)
	if err != nil {
		return Detail{}, fmt.Errorf("quiz has no version: %w", err)
	}
	questions, err := s.q.ListQuestionsForVersion(ctx, version.ID)
	if err != nil {
		return Detail{}, err
	}
	options, err := s.q.ListOptionsForVersion(ctx, version.ID)
	if err != nil {
		return Detail{}, err
	}
	optionsByQuestion := make(map[uuid.UUID][]store.QuizOption)
	for _, option := range options {
		optionsByQuestion[option.QuestionID] = append(optionsByQuestion[option.QuestionID], option)
	}
	ownerID := platform.UUIDPtr(quiz.OwnerID)
	isOwner := ownerID != nil && *ownerID == userID
	if includeAnswers && !isOwner && quiz.Visibility != "system" {
		return Detail{}, platform.Forbidden("Only the quiz owner can view the answer key.")
	}
	detail := Detail{
		Quiz: Summary{
			ID:          quiz.ID,
			OwnerID:     ownerID,
			Title:       quiz.Title,
			Description: quiz.Description,
			Source:      quiz.Source,
			Visibility:  quiz.Visibility,
			IsOwner:     isOwner,
			UpdatedAt:   platform.TimeValue(quiz.UpdatedAt),
		},
		VersionID: version.ID,
		Version:   version.VersionNumber,
		Questions: make([]Question, 0, len(questions)),
	}
	for _, question := range questions {
		view := Question{
			ID:          question.ID,
			SourceID:    question.SourceID,
			Position:    question.Position,
			Type:        question.Type,
			Prompt:      question.Prompt,
			Explanation: question.Explanation,
			Options:     make([]Option, 0, len(optionsByQuestion[question.ID])),
		}
		for _, option := range optionsByQuestion[question.ID] {
			view.Options = append(view.Options, Option{ID: option.ID, OptionRef: option.OptionRef, Text: option.Text})
			if includeAnswers && option.IsCorrect {
				ref := option.OptionRef
				view.CorrectOptionID = &ref
			}
		}
		if includeAnswers && question.Type == string(domain.QuestionTrueFalse) {
			view.CorrectAnswer = question.CorrectAnswer
		}
		detail.Questions = append(detail.Questions, view)
	}
	return detail, nil
}

func (s *Service) Validate(document string) (domain.QuizSummary, []domain.Issue) {
	result := domain.ParseQuizJSON(document)
	if !result.OK() {
		return domain.QuizSummary{}, result.Issues
	}
	return domain.SummarizeQuiz(*result.Quiz), nil
}

func (s *Service) Import(ctx context.Context, userID uuid.UUID, document, mode string) (ImportResult, []domain.Issue, error) {
	result := domain.ParseQuizJSON(document)
	if !result.OK() {
		return ImportResult{}, result.Issues, nil
	}
	quiz := *result.Quiz
	hash := domain.ComputeContentHash(quiz)

	if mode != "copy" {
		existing, err := s.q.FindQuizByOwnerHash(ctx, store.FindQuizByOwnerHashParams{
			OwnerID:     platform.PgUUID(&userID),
			ContentHash: hash,
		})
		if err == nil {
			version, versionErr := s.q.GetLatestQuizVersion(ctx, existing.ID)
			versionNumber := int32(1)
			if versionErr == nil {
				versionNumber = version.VersionNumber
			}
			id := existing.ID
			return ImportResult{QuizID: id, Status: "duplicate", ExistingQuizID: &id, ExistingTitle: existing.Title, Version: versionNumber}, nil, nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return ImportResult{}, nil, err
		}
	}

	quizID, version, err := s.createQuiz(ctx, userID, quiz, hash, "import", "private")
	if err != nil {
		return ImportResult{}, nil, err
	}
	return ImportResult{QuizID: quizID, Status: "imported", Version: version}, nil, nil
}

func (s *Service) SaveDesigned(ctx context.Context, userID uuid.UUID, document string) (ImportResult, []domain.Issue, error) {
	result := domain.ParseQuizJSON(document)
	if !result.OK() {
		return ImportResult{}, result.Issues, nil
	}
	quiz := *result.Quiz
	hash := domain.ComputeContentHash(quiz)
	quizID, version, err := s.createQuiz(ctx, userID, quiz, hash, "designed", "private")
	if err != nil {
		return ImportResult{}, nil, err
	}
	return ImportResult{QuizID: quizID, Status: "imported", Version: version}, nil, nil
}

func (s *Service) Update(ctx context.Context, userID, quizID uuid.UUID, document string) (ImportResult, []domain.Issue, error) {
	result := domain.ParseQuizJSON(document)
	if !result.OK() {
		return ImportResult{}, result.Issues, nil
	}
	quiz := *result.Quiz
	hash := domain.ComputeContentHash(quiz)

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return ImportResult{}, nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	existing, err := q.GetQuiz(ctx, quizID)
	if err != nil || !existing.OwnerID.Valid || uuid.UUID(existing.OwnerID.Bytes) != userID {
		return ImportResult{}, nil, platform.NotFound("Quiz not found.")
	}
	latest, err := q.GetLatestQuizVersion(ctx, quizID)
	if err != nil {
		return ImportResult{}, nil, err
	}
	nextVersion := latest.VersionNumber + 1
	versionID := uuid.New()
	if _, err := q.CreateQuizVersion(ctx, store.CreateQuizVersionParams{
		ID:            versionID,
		QuizID:        quizID,
		VersionNumber: nextVersion,
		ContentHash:   hash,
		Title:         quiz.Title,
		Description:   quiz.Description,
		SchemaVersion: int32(quiz.SchemaVersion),
	}); err != nil {
		return ImportResult{}, nil, err
	}
	if err := insertContent(ctx, q, versionID, quiz); err != nil {
		return ImportResult{}, nil, err
	}
	if err := q.UpdateQuizMetadata(ctx, store.UpdateQuizMetadataParams{
		ID:          quizID,
		Title:       quiz.Title,
		Description: quiz.Description,
		ContentHash: hash,
	}); err != nil {
		return ImportResult{}, nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return ImportResult{}, nil, err
	}
	return ImportResult{QuizID: quizID, Status: "updated", Version: nextVersion}, nil, nil
}

func (s *Service) Delete(ctx context.Context, userID, quizID uuid.UUID) error {
	quiz, err := s.q.GetQuiz(ctx, quizID)
	if err != nil {
		return platform.NotFound("Quiz not found.")
	}
	if !quiz.OwnerID.Valid || uuid.UUID(quiz.OwnerID.Bytes) != userID {
		return platform.NotFound("Quiz not found.")
	}
	attempts, err := s.q.CountQuizAttempts(ctx, quizID)
	if err != nil {
		return err
	}
	if attempts > 0 {
		return s.q.SoftDeleteQuiz(ctx, quizID)
	}
	return s.q.HardDeleteQuiz(ctx, quizID)
}

func (s *Service) createQuiz(ctx context.Context, userID uuid.UUID, quiz domain.ValidatedQuiz, hash, source, visibility string) (uuid.UUID, int32, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return uuid.Nil, 0, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	quizID := uuid.New()
	if _, err := q.CreateQuiz(ctx, store.CreateQuizParams{
		ID:          quizID,
		OwnerID:     platform.PgUUID(&userID),
		Title:       quiz.Title,
		Description: quiz.Description,
		Source:      source,
		Visibility:  visibility,
		ContentHash: hash,
	}); err != nil {
		return uuid.Nil, 0, err
	}
	versionID := uuid.New()
	if _, err := q.CreateQuizVersion(ctx, store.CreateQuizVersionParams{
		ID:            versionID,
		QuizID:        quizID,
		VersionNumber: 1,
		ContentHash:   hash,
		Title:         quiz.Title,
		Description:   quiz.Description,
		SchemaVersion: int32(quiz.SchemaVersion),
	}); err != nil {
		return uuid.Nil, 0, err
	}
	if err := insertContent(ctx, q, versionID, quiz); err != nil {
		return uuid.Nil, 0, err
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, 0, err
	}
	return quizID, 1, nil
}

func insertContent(ctx context.Context, q *store.Queries, versionID uuid.UUID, quiz domain.ValidatedQuiz) error {
	for index, question := range quiz.Questions {
		questionID := uuid.New()
		var correctAnswer *bool
		if question.Type == domain.QuestionTrueFalse {
			correctAnswer = question.CorrectAnswer
		}
		if _, err := q.CreateQuestion(ctx, store.CreateQuestionParams{
			ID:            questionID,
			QuizVersionID: versionID,
			Position:      int32(index),
			SourceID:      question.ID,
			Type:          string(question.Type),
			Prompt:        question.Prompt,
			Explanation:   question.Explanation,
			CorrectAnswer: correctAnswer,
		}); err != nil {
			return err
		}
		for optionIndex, option := range question.Options {
			isCorrect := question.CorrectOptionID != nil && *question.CorrectOptionID == option.ID
			if _, err := q.CreateQuizOption(ctx, store.CreateQuizOptionParams{
				ID:         uuid.New(),
				QuestionID: questionID,
				Position:   int32(optionIndex),
				OptionRef:  option.ID,
				Text:       option.Text,
				IsCorrect:  isCorrect,
			}); err != nil {
				return err
			}
		}
	}
	return nil
}

func (s *Service) SystemQuizCount(ctx context.Context) (int64, error) {
	var count int64
	err := s.pool.QueryRow(ctx, `SELECT count(*)::bigint FROM quizzes WHERE visibility = 'system' AND deleted_at IS NULL`).Scan(&count)
	return count, err
}

func (s *Service) MarkSeeded(ctx context.Context) error {
	_, err := s.pool.Exec(ctx, `INSERT INTO system_settings (key, value) VALUES ('sample_quiz_seeded', now()::text) ON CONFLICT (key) DO UPDATE SET value = excluded.value`)
	return err
}

func (s *Service) IsSeeded(ctx context.Context) (bool, error) {
	var exists bool
	err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM system_settings WHERE key = 'sample_quiz_seeded')`).Scan(&exists)
	return exists, err
}

func NormalizeMode(mode string) string {
	if strings.EqualFold(strings.TrimSpace(mode), "copy") {
		return "copy"
	}
	return "create"
}
