package httpapi_test

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/db"
	"helloquez/api/internal/httpapi"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/quizzes"
)

type testServer struct {
	api    *httptest.Server
	client *http.Client
	pool   *pgxpool.Pool
}

func newTestServer(t *testing.T) testServer {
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
	if err := quizzes.NewService(pool).SeedSystem(ctx); err != nil {
		t.Fatalf("seed: %v", err)
	}

	cfg := platform.Config{
		Env:            "test",
		SessionCookie:  "hq_session",
		SessionTTL:     24 * time.Hour,
		GuestTTL:       24 * time.Hour,
		WebURL:         "http://example.test",
		AllowedOrigins: []string{"http://example.test"},
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	api := httptest.NewServer(httpapi.NewServer(cfg, logger, pool).Router())
	t.Cleanup(api.Close)
	jar, _ := cookiejar.New(nil)
	return testServer{api: api, client: &http.Client{Jar: jar}, pool: pool}
}

func (s testServer) do(t *testing.T, method, path string, body any, out any) *http.Response {
	t.Helper()
	var reader io.Reader
	if body != nil {
		encoded, err := json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal: %v", err)
		}
		reader = bytes.NewReader(encoded)
	}
	request, err := http.NewRequest(method, s.api.URL+path, reader)
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	if body != nil {
		request.Header.Set("Content-Type", "application/json")
	}
	response, err := s.client.Do(request)
	if err != nil {
		t.Fatalf("do: %v", err)
	}
	defer response.Body.Close()
	if out != nil {
		if err := json.NewDecoder(response.Body).Decode(out); err != nil {
			t.Fatalf("decode %s %s: %v", method, path, err)
		}
	}
	return response
}

func TestGuestLifecycleAndUpgrade(t *testing.T) {
	server := newTestServer(t)

	var guest struct {
		User struct {
			ID      uuid.UUID `json:"id"`
			IsGuest bool      `json:"is_guest"`
		} `json:"user"`
	}
	response := server.do(t, http.MethodPost, "/v1/auth/guest", map[string]any{}, &guest)
	if response.StatusCode != http.StatusCreated || !guest.User.IsGuest {
		t.Fatalf("guest status=%d user=%+v", response.StatusCode, guest.User)
	}

	var library struct {
		Quizzes []struct {
			ID string `json:"id"`
		} `json:"quizzes"`
	}
	response = server.do(t, http.MethodGet, "/v1/quizzes", nil, &library)
	if response.StatusCode != http.StatusOK || len(library.Quizzes) != 1 {
		t.Fatalf("library status=%d count=%d", response.StatusCode, len(library.Quizzes))
	}

	var state struct {
		Attempt struct {
			ID string `json:"id"`
		} `json:"attempt"`
		Questions []struct {
			ID      uuid.UUID `json:"id"`
			Type    string    `json:"type"`
			Options []struct {
				ID uuid.UUID `json:"id"`
			} `json:"options"`
		} `json:"questions"`
	}
	response = server.do(t, http.MethodPost, "/v1/attempts", map[string]string{"quiz_id": library.Quizzes[0].ID}, &state)
	if response.StatusCode != http.StatusOK || len(state.Questions) != 6 {
		t.Fatalf("start status=%d questions=%d", response.StatusCode, len(state.Questions))
	}

	for _, question := range state.Questions {
		var body map[string]any
		if question.Type == "multiple_choice" {
			var optionID uuid.UUID
			if err := server.pool.QueryRow(context.Background(),
				`SELECT id FROM quiz_options WHERE question_id = $1 AND is_correct`, question.ID,
			).Scan(&optionID); err != nil {
				t.Fatalf("correct option: %v", err)
			}
			body = map[string]any{"option_id": optionID.String()}
		} else {
			body = map[string]any{"answer": true}
		}
		response = server.do(t, http.MethodPut, "/v1/attempts/"+state.Attempt.ID+"/answers/"+question.ID.String(), body, nil)
		if response.StatusCode != http.StatusOK {
			t.Fatalf("answer status=%d", response.StatusCode)
		}
	}

	var completed struct {
		Attempt struct {
			Status   string  `json:"status"`
			XP       int     `json:"xp_awarded"`
			Accuracy float64 `json:"accuracy"`
		} `json:"attempt"`
	}
	response = server.do(t, http.MethodPost, "/v1/attempts/"+state.Attempt.ID+"/complete", map[string]any{}, &completed)
	if response.StatusCode != http.StatusOK || completed.Attempt.Status != "completed" || completed.Attempt.XP != 65 {
		t.Fatalf("complete status=%d attempt=%+v", response.StatusCode, completed.Attempt)
	}

	var stats struct {
		TotalXP           int `json:"total_xp"`
		CompletedSessions int `json:"completed_sessions"`
		CurrentStreak     int `json:"current_streak"`
	}
	response = server.do(t, http.MethodGet, "/v1/stats", nil, &stats)
	if response.StatusCode != http.StatusOK || stats.TotalXP != 65 || stats.CompletedSessions != 1 || stats.CurrentStreak != 1 {
		t.Fatalf("stats status=%d stats=%+v", response.StatusCode, stats)
	}

	// The guest upgrades in place; its attempt history stays with the same id.
	var registered struct {
		User struct {
			ID      uuid.UUID `json:"id"`
			IsGuest bool      `json:"is_guest"`
			Email   string    `json:"email"`
		} `json:"user"`
	}
	response = server.do(t, http.MethodPost, "/v1/auth/register", map[string]string{
		"email":        "httpapi@example.com",
		"password":     "password123",
		"display_name": "HTTP Tester",
		"locale":       "en",
		"timezone":     "UTC",
	}, &registered)
	if response.StatusCode != http.StatusCreated || registered.User.IsGuest || registered.User.ID != guest.User.ID {
		t.Fatalf("register status=%d user=%+v guest=%+v", response.StatusCode, registered.User, guest.User)
	}

	var me struct {
		User struct {
			ID    uuid.UUID `json:"id"`
			Email string    `json:"email"`
		} `json:"user"`
	}
	response = server.do(t, http.MethodGet, "/v1/me", nil, &me)
	if response.StatusCode != http.StatusOK || me.User.ID != guest.User.ID || me.User.Email != "httpapi@example.com" {
		t.Fatalf("me status=%d user=%+v", response.StatusCode, me.User)
	}

	response = server.do(t, http.MethodPost, "/v1/auth/logout", map[string]any{}, nil)
	if response.StatusCode != http.StatusNoContent {
		t.Fatalf("logout status=%d", response.StatusCode)
	}
	response = server.do(t, http.MethodGet, "/v1/me", nil, nil)
	if response.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 after logout, got %d", response.StatusCode)
	}
}

func TestLoginClaimsGuestHistory(t *testing.T) {
	server := newTestServer(t)
	ctx := context.Background()

	// Create an account, then sign out.
	var guest struct {
		User struct {
			ID uuid.UUID `json:"id"`
		} `json:"user"`
	}
	server.do(t, http.MethodPost, "/v1/auth/guest", map[string]any{}, &guest)
	var account struct {
		User struct {
			ID uuid.UUID `json:"id"`
		} `json:"user"`
	}
	response := server.do(t, http.MethodPost, "/v1/auth/register", map[string]string{
		"email": "claim@example.com", "password": "password123", "display_name": "Claim",
	}, &account)
	if response.StatusCode != http.StatusCreated {
		t.Fatalf("register status=%d", response.StatusCode)
	}
	server.do(t, http.MethodPost, "/v1/auth/logout", map[string]any{}, nil)

	// A new guest completes an attempt. Insert it directly so the test focuses
	// on the claim transition rather than replaying the quiz UI.
	var guest2 struct {
		User struct {
			ID uuid.UUID `json:"id"`
		} `json:"user"`
	}
	server.do(t, http.MethodPost, "/v1/auth/guest", map[string]any{}, &guest2)
	var quizID, versionID uuid.UUID
	if err := server.pool.QueryRow(ctx, `
		SELECT q.id, v.id FROM quizzes q
		JOIN quiz_versions v ON v.quiz_id = q.id
		WHERE q.visibility = 'system' AND q.deleted_at IS NULL
		ORDER BY v.version_number DESC LIMIT 1`,
	).Scan(&quizID, &versionID); err != nil {
		t.Fatalf("select system quiz: %v", err)
	}
	attemptID := uuid.New()
	if _, err := server.pool.Exec(ctx, `
		INSERT INTO attempts (
			id, user_id, quiz_id, quiz_version_id, status, total_questions,
			correct_count, accuracy, xp_awarded, started_at, completed_at,
			completed_local_date, last_activity_at
		) VALUES ($1,$2,$3,$4,'completed',1,1,1,15,now(),now(),current_date,now())`,
		attemptID, guest2.User.ID, quizID, versionID,
	); err != nil {
		t.Fatalf("insert attempt: %v", err)
	}

	// Signing into the existing account while the guest cookie is present
	// claims the guest's history.
	response = server.do(t, http.MethodPost, "/v1/auth/login", map[string]string{
		"email": "claim@example.com", "password": "password123",
	}, nil)
	if response.StatusCode != http.StatusOK {
		t.Fatalf("login status=%d", response.StatusCode)
	}
	var stats struct {
		TotalXP           int `json:"total_xp"`
		CompletedSessions int `json:"completed_sessions"`
	}
	response = server.do(t, http.MethodGet, "/v1/stats", nil, &stats)
	if response.StatusCode != http.StatusOK || stats.TotalXP != 15 || stats.CompletedSessions != 1 {
		t.Fatalf("stats status=%d stats=%+v", response.StatusCode, stats)
	}
	var owner uuid.UUID
	if err := server.pool.QueryRow(ctx, `SELECT user_id FROM attempts WHERE id = $1`, attemptID).Scan(&owner); err != nil {
		t.Fatalf("read owner: %v", err)
	}
	if owner != account.User.ID {
		t.Fatalf("attempt owner=%s want=%s", owner, account.User.ID)
	}
	var guestExists bool
	if err := server.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE id = $1)`, guest2.User.ID).Scan(&guestExists); err != nil {
		t.Fatalf("guest existence: %v", err)
	}
	if guestExists {
		t.Fatal("guest principal should be removed after claim")
	}
}
