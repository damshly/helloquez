package play_test

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/db"
	"helloquez/api/internal/domain"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/play"
	"helloquez/api/internal/quizzes"
	"helloquez/api/internal/reporting"
	"helloquez/api/internal/store"
)

func testPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	url := os.Getenv("HQ_TEST_DATABASE_URL")
	if url == "" {
		t.Skip("HQ_TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	pool, err := platform.Connect(ctx, url)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	t.Cleanup(pool.Close)
	lock, err := pool.Acquire(ctx)
	if err != nil {
		t.Fatalf("acquire test lock connection: %v", err)
	}
	if _, err := lock.Exec(ctx, `SELECT pg_advisory_lock(741852963)`); err != nil {
		lock.Release()
		t.Fatalf("acquire test lock: %v", err)
	}
	t.Cleanup(func() {
		_, _ = lock.Exec(context.Background(), `SELECT pg_advisory_unlock(741852963)`)
		lock.Release()
	})
	if err := platform.Migrate(ctx, pool, db.Migrations); err != nil {
		t.Fatalf("migrate: %v", err)
	}
	if _, err := pool.Exec(ctx, `TRUNCATE users, quizzes, sessions, system_settings CASCADE`); err != nil {
		t.Fatalf("truncate: %v", err)
	}
	return pool
}

func createUser(t *testing.T, pool *pgxpool.Pool, email string) uuid.UUID {
	t.Helper()
	hash := "$argon2id$v=19$m=65536,t=3,p=2$c2FsdHNhbHRzYWx0c2FsdA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
	user, err := store.New(pool).CreateUser(context.Background(), store.CreateUserParams{
		ID:              uuid.New(),
		Email:           &email,
		PasswordHash:    &hash,
		IsGuest:         false,
		DisplayName:     "Tester",
		Locale:          "en",
		Timezone:        "UTC",
		EmailVerifiedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
	})
	if err != nil {
		t.Fatalf("create user: %v", err)
	}
	return user.ID
}

func TestAttemptLifecycleAndStatsAreUserScoped(t *testing.T) {
	pool := testPool(t)
	ctx := context.Background()
	userID := createUser(t, pool, "one@example.com")
	otherID := createUser(t, pool, "two@example.com")

	quizService := quizzes.NewService(pool)
	if err := quizService.SeedSystem(ctx); err != nil {
		t.Fatalf("seed: %v", err)
	}
	list, err := quizService.List(ctx, userID)
	if err != nil || len(list) != 1 {
		t.Fatalf("list quizzes: %v %d", err, len(list))
	}
	quizID := list[0].ID

	playService := play.NewService(pool, quizService)
	state, err := playService.Start(ctx, play.StartInput{UserID: userID, QuizID: quizID})
	if err != nil {
		t.Fatalf("start: %v", err)
	}
	if state.Attempt.TotalQuestions != 6 {
		t.Fatalf("expected 6 questions, got %d", state.Attempt.TotalQuestions)
	}

	for _, question := range state.Questions {
		if question.Type == string(domain.QuestionMultipleChoice) {
			var optionID uuid.UUID
			if err := pool.QueryRow(ctx, `SELECT id FROM quiz_options WHERE question_id = $1 AND is_correct`, question.ID).Scan(&optionID); err != nil {
				t.Fatalf("correct option: %v", err)
			}
			if _, err := playService.SubmitAnswer(ctx, userID, state.Attempt.ID, question.ID, &optionID, nil); err != nil {
				t.Fatalf("submit mc: %v", err)
			}
		} else {
			answer := true
			if _, err := playService.SubmitAnswer(ctx, userID, state.Attempt.ID, question.ID, nil, &answer); err != nil {
				t.Fatalf("submit tf: %v", err)
			}
		}
	}

	completed, err := playService.Complete(ctx, userID, state.Attempt.ID)
	if err != nil {
		t.Fatalf("complete: %v", err)
	}
	if completed.Status != domain.AttemptCompleted || completed.CorrectCount != 6 || completed.XPAwarded != 65 {
		t.Fatalf("unexpected completion: %+v", completed)
	}

	again, err := playService.Complete(ctx, userID, state.Attempt.ID)
	if err != nil {
		t.Fatalf("complete again: %v", err)
	}
	if again.XPAwarded != 65 {
		t.Fatalf("XP was awarded twice: %+v", again)
	}

	if _, err := playService.SubmitAnswer(ctx, userID, state.Attempt.ID, state.Questions[0].ID, nil, nil); err == nil {
		t.Fatal("expected finished attempt to reject answers")
	}

	if _, err := playService.GetState(ctx, otherID, state.Attempt.ID); err == nil {
		t.Fatal("other user must not read the attempt")
	}

	review, err := playService.Review(ctx, userID, state.Attempt.ID)
	if err != nil {
		t.Fatalf("review: %v", err)
	}
	if len(review.Entries) != 6 {
		t.Fatalf("expected 6 review entries, got %d", len(review.Entries))
	}

	reportService := reporting.NewService(pool)
	dashboard, err := reportService.Dashboard(ctx, userID, "UTC")
	if err != nil {
		t.Fatalf("dashboard: %v", err)
	}
	if dashboard.TotalXP != 65 || dashboard.CompletedSessions != 1 || dashboard.CurrentStreak != 1 {
		t.Fatalf("unexpected dashboard: %+v", dashboard)
	}
	otherDashboard, err := reportService.Dashboard(ctx, otherID, "UTC")
	if err != nil {
		t.Fatalf("other dashboard: %v", err)
	}
	if otherDashboard.TotalXP != 0 || otherDashboard.CompletedSessions != 0 {
		t.Fatalf("stats leaked across users: %+v", otherDashboard)
	}
}

func TestFirstAnswerWinsAndAbandonRules(t *testing.T) {
	pool := testPool(t)
	ctx := context.Background()
	userID := createUser(t, pool, "first@example.com")
	quizService := quizzes.NewService(pool)
	if err := quizService.SeedSystem(ctx); err != nil {
		t.Fatalf("seed: %v", err)
	}
	list, _ := quizService.List(ctx, userID)
	playService := play.NewService(pool, quizService)
	state, err := playService.Start(ctx, play.StartInput{UserID: userID, QuizID: list[0].ID})
	if err != nil {
		t.Fatalf("start: %v", err)
	}
	question := state.Questions[0]
	if question.Type != string(domain.QuestionMultipleChoice) {
		t.Fatal("first question must be multiple choice")
	}
	// Submit the first option, then a different option. The stored answer must win.
	first := question.Options[0].ID
	second := question.Options[1].ID
	if _, err := playService.SubmitAnswer(ctx, userID, state.Attempt.ID, question.ID, &first, nil); err != nil {
		t.Fatalf("first submit: %v", err)
	}
	feedback, err := playService.SubmitAnswer(ctx, userID, state.Attempt.ID, question.ID, &second, nil)
	if err != nil {
		t.Fatalf("second submit: %v", err)
	}
	if feedback.SelectedOptionID == nil || *feedback.SelectedOptionID != first {
		t.Fatalf("first answer did not win: %+v", feedback)
	}

	if err := playService.Abandon(ctx, userID, state.Attempt.ID); err != nil {
		t.Fatalf("abandon: %v", err)
	}
	if err := playService.Abandon(ctx, userID, state.Attempt.ID); err != nil {
		t.Fatalf("abandon should be idempotent: %v", err)
	}
}
