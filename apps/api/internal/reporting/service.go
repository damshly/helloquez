package reporting

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/internal/domain"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/store"
)

type Summary struct {
	TotalXP                int64      `json:"total_xp"`
	QuizCount              int64      `json:"quiz_count"`
	CompletedSessions      int64      `json:"completed_sessions"`
	AbandonedSessions      int64      `json:"abandoned_sessions"`
	TotalAnswers           int64      `json:"total_answers"`
	CorrectAnswers         int64      `json:"correct_answers"`
	Accuracy               float64    `json:"accuracy"`
	AverageAttemptAccuracy float64    `json:"average_attempt_accuracy"`
	CurrentStreak          int        `json:"current_streak"`
	LongestStreak          int        `json:"longest_streak"`
	LastActiveAt           *time.Time `json:"last_active_at,omitempty"`
}

type Daily struct {
	Date     string `json:"date"`
	Attempts int64  `json:"attempts"`
	XP       int64  `json:"xp"`
}

type Recent struct {
	AttemptID      uuid.UUID `json:"attempt_id"`
	QuizID         uuid.UUID `json:"quiz_id"`
	QuizTitle      string    `json:"quiz_title"`
	CorrectCount   int32     `json:"correct_count"`
	TotalQuestions int32     `json:"total_questions"`
	Accuracy       float64   `json:"accuracy"`
	XPAwarded      int32     `json:"xp_awarded"`
	CompletedAt    time.Time `json:"completed_at"`
}

type QuizBreakdown struct {
	QuizID            uuid.UUID  `json:"quiz_id"`
	Title             string     `json:"title"`
	CompletedAttempts int64      `json:"completed_attempts"`
	BestAccuracy      *float64   `json:"best_accuracy,omitempty"`
	TotalXP           int64      `json:"total_xp"`
	LastAttemptAt     *time.Time `json:"last_attempt_at,omitempty"`
}

type Dashboard struct {
	Summary
	Daily   []Daily         `json:"daily"`
	Quizzes []QuizBreakdown `json:"quizzes"`
	Recent  []Recent        `json:"recent"`
}

type Service struct {
	pool *pgxpool.Pool
	q    *store.Queries
}

func NewService(pool *pgxpool.Pool) *Service {
	return &Service{pool: pool, q: store.New(pool)}
}

func (s *Service) Dashboard(ctx context.Context, userID uuid.UUID, timezone string) (Dashboard, error) {
	attemptTotals, err := s.q.GetAttemptTotals(ctx, userID)
	if err != nil {
		return Dashboard{}, err
	}
	answerTotals, err := s.q.GetAnswerTotals(ctx, userID)
	if err != nil {
		return Dashboard{}, err
	}
	quizCount, err := s.q.CountVisibleQuizzes(ctx, platform.PgUUID(&userID))
	if err != nil {
		return Dashboard{}, err
	}
	dates, err := s.q.GetCompletedLocalDates(ctx, userID)
	if err != nil {
		return Dashboard{}, err
	}

	loc, err := time.LoadLocation(timezone)
	if err != nil {
		loc = time.UTC
	}
	now := time.Now().In(loc)
	today, _ := time.Parse("2006-01-02", now.Format("2006-01-02"))
	start := today.AddDate(0, 0, -6)

	dailyRows, err := s.q.GetDailyActivity(ctx, store.GetDailyActivityParams{
		UserID:  userID,
		Column2: platform.PgDate(start),
	})
	if err != nil {
		return Dashboard{}, err
	}
	dailyMap := make(map[string]Daily, len(dailyRows))
	for _, row := range dailyRows {
		dailyMap[row.Date] = Daily{Date: row.Date, Attempts: row.Attempts, XP: row.Xp}
	}
	daily := make([]Daily, 0, 7)
	for offset := 0; offset < 7; offset++ {
		date := start.AddDate(0, 0, offset).Format("2006-01-02")
		item, ok := dailyMap[date]
		if !ok {
			item = Daily{Date: date}
		}
		daily = append(daily, item)
	}

	recentRows, err := s.q.GetRecentActivity(ctx, store.GetRecentActivityParams{UserID: userID, Limit: 5})
	if err != nil {
		return Dashboard{}, err
	}
	recent := make([]Recent, 0, len(recentRows))
	for _, row := range recentRows {
		recent = append(recent, Recent{
			AttemptID:      row.AttemptID,
			QuizID:         row.QuizID,
			QuizTitle:      row.QuizTitle,
			CorrectCount:   row.CorrectCount,
			TotalQuestions: row.TotalQuestions,
			Accuracy:       row.Accuracy,
			XPAwarded:      row.XpAwarded,
			CompletedAt:    platform.TimeValue(row.CompletedAt),
		})
	}

	breakdownRows, err := s.q.GetQuizBreakdown(ctx, userID)
	if err != nil {
		return Dashboard{}, err
	}
	breakdown := make([]QuizBreakdown, 0, len(breakdownRows))
	for _, row := range breakdownRows {
		item := QuizBreakdown{
			QuizID:            row.QuizID,
			Title:             row.Title,
			CompletedAttempts: row.CompletedAttempts,
			TotalXP:           row.TotalXp,
		}
		if row.CompletedAttempts > 0 {
			accuracy := row.BestAccuracy
			item.BestAccuracy = &accuracy
		}
		if row.LastAttemptAt.Valid {
			t := row.LastAttemptAt.Time
			item.LastAttemptAt = &t
		}
		breakdown = append(breakdown, item)
	}

	streak := domain.CalculateStreak(dates, now)
	accuracy := domain.CalculateAccuracy(int(answerTotals.CorrectAnswers), int(answerTotals.TotalAnswers))

	return Dashboard{
		Summary: Summary{
			TotalXP:                attemptTotals.TotalXp,
			QuizCount:              quizCount,
			CompletedSessions:      attemptTotals.CompletedSessions,
			AbandonedSessions:      attemptTotals.AbandonedSessions,
			TotalAnswers:           answerTotals.TotalAnswers,
			CorrectAnswers:         answerTotals.CorrectAnswers,
			Accuracy:               accuracy,
			AverageAttemptAccuracy: attemptTotals.AverageAttemptAccuracy,
			CurrentStreak:          streak.Current,
			LongestStreak:          streak.Longest,
			LastActiveAt:           platform.TimePtr(attemptTotals.LastActiveAt),
		},
		Daily:   daily,
		Quizzes: breakdown,
		Recent:  recent,
	}, nil
}
