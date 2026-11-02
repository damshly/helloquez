package quizzes

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"

	"helloquez/api/internal/domain"
	"helloquez/api/internal/store"
)

const sampleQuizDocument = `{
  "schemaVersion": 1,
  "title": "HelloQuez Starter",
  "description": "A short tour of the quiz engine: multiple choice, true/false, explanations and XP.",
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice",
      "prompt": "Which HTTP status code means the request was understood but the resource does not exist?",
      "options": [
        { "id": "a", "text": "200" },
        { "id": "b", "text": "404" },
        { "id": "c", "text": "500" }
      ],
      "correctOptionId": "b",
      "explanation": "404 Not Found is the standard response for a missing resource."
    },
    {
      "id": "q2",
      "type": "true_false",
      "prompt": "A PostgreSQL transaction can be rolled back after a failed statement.",
      "correctAnswer": true,
      "explanation": "PostgreSQL marks the transaction aborted and it can be rolled back cleanly."
    },
    {
      "id": "q3",
      "type": "multiple_choice",
      "prompt": "What does an idempotent write guarantee?",
      "options": [
        { "id": "a", "text": "It always returns 200" },
        { "id": "b", "text": "Repeating it does not change the result" },
        { "id": "c", "text": "It never touches the database" }
      ],
      "correctOptionId": "b",
      "explanation": "An idempotent operation can be safely retried; the final state is the same."
    },
    {
      "id": "q4",
      "type": "true_false",
      "prompt": "Accuracy is correct answers divided by the questions in the attempt.",
      "correctAnswer": true,
      "explanation": "That is the per-attempt accuracy used on the results screen."
    },
    {
      "id": "q5",
      "type": "multiple_choice",
      "prompt": "Which direction should an Arabic interface use?",
      "options": [
        { "id": "a", "text": "Left to right" },
        { "id": "b", "text": "Right to left" },
        { "id": "c", "text": "Top to bottom only" }
      ],
      "correctOptionId": "b",
      "explanation": "Arabic is written right to left; the layout mirrors with logical CSS properties."
    },
    {
      "id": "q6",
      "type": "true_false",
      "prompt": "The first recorded answer to a question is the one that counts.",
      "correctAnswer": true,
      "explanation": "Repeated submissions return the stored answer instead of overwriting it."
    }
  ]
}`

func (s *Service) SeedSystem(ctx context.Context) error {
	seeded, err := s.IsSeeded(ctx)
	if err != nil {
		return err
	}
	if seeded {
		return nil
	}
	count, err := s.SystemQuizCount(ctx)
	if err != nil {
		return err
	}
	if count > 0 {
		return s.MarkSeeded(ctx)
	}

	result := domain.ParseQuizJSON(sampleQuizDocument)
	if !result.OK() {
		return fmt.Errorf("bundled sample quiz is invalid: %v", result.Issues)
	}
	quiz := *result.Quiz
	hash := domain.ComputeContentHash(quiz)

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	quizID := uuid.New()
	if _, err := q.CreateQuiz(ctx, store.CreateQuizParams{
		ID:          quizID,
		OwnerID:     pgtype.UUID{},
		Title:       quiz.Title,
		Description: quiz.Description,
		Source:      "system",
		Visibility:  "system",
		ContentHash: hash,
	}); err != nil {
		return err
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
		return err
	}
	if err := insertContent(ctx, q, versionID, quiz); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO system_settings (key, value) VALUES ('sample_quiz_seeded', now()::text) ON CONFLICT (key) DO UPDATE SET value = excluded.value`); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
