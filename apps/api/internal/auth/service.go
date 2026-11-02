package auth

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/internal/platform"
	"helloquez/api/internal/store"
)

var emailPattern = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

type User struct {
	ID          uuid.UUID `json:"id"`
	Email       string    `json:"email,omitempty"`
	IsGuest     bool      `json:"is_guest"`
	DisplayName string    `json:"display_name"`
	Locale      string    `json:"locale"`
	Timezone    string    `json:"timezone"`
	CreatedAt   time.Time `json:"created_at"`
}

type Service struct {
	pool *pgxpool.Pool
	q    *store.Queries
	cfg  platform.Config
}

func NewService(pool *pgxpool.Pool, cfg platform.Config) *Service {
	return &Service{pool: pool, q: store.New(pool), cfg: cfg}
}

func (s *Service) CreateGuest(ctx context.Context, userAgent, ipHash string) (User, string, time.Time, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	now := time.Now().UTC()
	expires := now.Add(s.cfg.GuestTTL)
	user, err := q.CreateUser(ctx, store.CreateUserParams{
		ID:          uuid.New(),
		IsGuest:     true,
		DisplayName: "Guest",
		Locale:      "en",
		Timezone:    "UTC",
		ExpiresAt:   pgtype.Timestamptz{Time: expires, Valid: true},
	})
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	token, sessionExpiry, err := s.createSession(ctx, q, user.ID, userAgent, ipHash)
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return User{}, "", time.Time{}, err
	}
	return fromStore(user), token, sessionExpiry, nil
}

func (s *Service) Register(ctx context.Context, currentUserID *uuid.UUID, email, password, displayName, locale, timezone, userAgent, ipHash string) (User, string, time.Time, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	displayName = strings.TrimSpace(displayName)
	if !emailPattern.MatchString(email) {
		return User{}, "", time.Time{}, platform.WithFields(
			platform.BadRequest("invalid_email", "Enter a valid email address."),
			platform.FieldError{Field: "email", Code: "invalid", Message: "Enter a valid email address."},
		)
	}
	if len(password) < 8 {
		return User{}, "", time.Time{}, platform.WithFields(
			platform.BadRequest("weak_password", "Password must be at least 8 characters."),
			platform.FieldError{Field: "password", Code: "too_short", Message: "Use at least 8 characters."},
		)
	}
	if locale != "en" && locale != "ar" {
		locale = "en"
	}
	if timezone == "" {
		timezone = "UTC"
	}
	if _, err := time.LoadLocation(timezone); err != nil {
		timezone = "UTC"
	}
	hash, err := HashPassword(password)
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	if displayName == "" {
		displayName = strings.Split(email, "@")[0]
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	var user store.User
	if currentUserID != nil {
		existing, getErr := q.GetUserByID(ctx, *currentUserID)
		if getErr != nil {
			return User{}, "", time.Time{}, platform.Unauthorized("")
		}
		if !existing.IsGuest {
			return User{}, "", time.Time{}, platform.Conflict("already_authenticated", "This session already belongs to an account.")
		}
		user, err = q.UpgradeGuest(ctx, store.UpgradeGuestParams{
			ID:           existing.ID,
			Email:        &email,
			PasswordHash: &hash,
			Column4:      displayName,
			Locale:       locale,
			Timezone:     timezone,
		})
	} else {
		user, err = q.CreateUser(ctx, store.CreateUserParams{
			ID:              uuid.New(),
			Email:           &email,
			PasswordHash:    &hash,
			IsGuest:         false,
			DisplayName:     displayName,
			Locale:          locale,
			Timezone:        timezone,
			EmailVerifiedAt: pgtype.Timestamptz{Time: time.Now().UTC(), Valid: true},
		})
	}
	if err != nil {
		if isUniqueViolation(err) {
			return User{}, "", time.Time{}, platform.WithFields(
				platform.Conflict("email_taken", "An account with that email already exists."),
				platform.FieldError{Field: "email", Code: "taken", Message: "This email is already registered."},
			)
		}
		return User{}, "", time.Time{}, err
	}

	token, sessionExpiry, err := s.createSession(ctx, q, user.ID, userAgent, ipHash)
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return User{}, "", time.Time{}, err
	}
	return fromStore(user), token, sessionExpiry, nil
}

func (s *Service) Login(ctx context.Context, email, password, userAgent, ipHash string) (User, string, time.Time, error) {
	email = strings.ToLower(strings.TrimSpace(email))
	user, err := s.q.GetUserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return User{}, "", time.Time{}, platform.NewError(http.StatusUnauthorized, "invalid_credentials", "Email or password is incorrect.")
		}
		return User{}, "", time.Time{}, err
	}
	if user.IsGuest || user.PasswordHash == nil || !VerifyPassword(password, *user.PasswordHash) {
		return User{}, "", time.Time{}, platform.NewError(http.StatusUnauthorized, "invalid_credentials", "Email or password is incorrect.")
	}
	token, sessionExpiry, err := s.createSession(ctx, s.q, user.ID, userAgent, ipHash)
	if err != nil {
		return User{}, "", time.Time{}, err
	}
	return fromStore(user), token, sessionExpiry, nil
}

func (s *Service) Authenticate(ctx context.Context, token string) (User, uuid.UUID, error) {
	if strings.TrimSpace(token) == "" {
		return User{}, uuid.Nil, platform.Unauthorized("")
	}
	session, err := s.q.GetSessionByToken(ctx, HashToken(token))
	if err != nil {
		return User{}, uuid.Nil, platform.Unauthorized("")
	}
	user, err := s.q.GetUserByID(ctx, session.UserID)
	if err != nil {
		return User{}, uuid.Nil, platform.Unauthorized("")
	}
	if user.IsGuest && user.ExpiresAt.Valid && user.ExpiresAt.Time.Before(time.Now()) {
		return User{}, uuid.Nil, platform.Unauthorized("This guest session has expired.")
	}
	_ = s.q.TouchSession(ctx, session.ID)
	return fromStore(user), session.ID, nil
}

// ClaimGuest moves a guest's attempts to an authenticated account and removes
// the guest principal. Conflicting open attempts are abandoned so the account
// keeps its own active session. Completed attempts and their XP are preserved.
func (s *Service) ClaimGuest(ctx context.Context, guestID, userID uuid.UUID) (int64, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return 0, err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := store.New(tx)

	guest, err := q.GetUserByID(ctx, guestID)
	if err != nil || !guest.IsGuest {
		return 0, nil
	}
	target, err := q.GetUserByID(ctx, userID)
	if err != nil || target.IsGuest {
		return 0, platform.NotFound("Account not found.")
	}
	if _, err := tx.Exec(ctx, `
		UPDATE attempts
		SET status = 'abandoned', last_activity_at = now()
		WHERE user_id = $1
		  AND status = 'in_progress'
		  AND quiz_id IN (
			SELECT quiz_id FROM attempts
			WHERE user_id = $2 AND status = 'in_progress'
		  )
	`, guestID, userID); err != nil {
		return 0, err
	}
	tag, err := tx.Exec(ctx, `UPDATE attempts SET user_id = $1 WHERE user_id = $2`, userID, guestID)
	if err != nil {
		return 0, err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM users WHERE id = $1 AND is_guest = true`, guestID); err != nil {
		return 0, err
	}
	if err := tx.Commit(ctx); err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}

func (s *Service) Logout(ctx context.Context, sessionID uuid.UUID) error {
	return s.q.RevokeSession(ctx, sessionID)
}

func (s *Service) UpdateProfile(ctx context.Context, userID uuid.UUID, displayName, locale, timezone string) (User, error) {
	current, err := s.q.GetUserByID(ctx, userID)
	if err != nil {
		return User{}, platform.NotFound("Account not found.")
	}
	if displayName == "" {
		displayName = current.DisplayName
	}
	if locale != "en" && locale != "ar" {
		locale = current.Locale
	}
	if timezone == "" {
		timezone = current.Timezone
	}
	if _, err := time.LoadLocation(timezone); err != nil {
		return User{}, platform.WithFields(
			platform.BadRequest("invalid_timezone", "Choose a valid time zone."),
			platform.FieldError{Field: "timezone", Code: "invalid", Message: "Unknown IANA time zone."},
		)
	}
	updated, err := s.q.UpdateUserProfile(ctx, store.UpdateUserProfileParams{
		ID:          userID,
		DisplayName: strings.TrimSpace(displayName),
		Locale:      locale,
		Timezone:    timezone,
	})
	if err != nil {
		return User{}, err
	}
	return fromStore(updated), nil
}

func (s *Service) GetUser(ctx context.Context, userID uuid.UUID) (User, error) {
	user, err := s.q.GetUserByID(ctx, userID)
	if err != nil {
		return User{}, platform.NotFound("Account not found.")
	}
	return fromStore(user), nil
}

func (s *Service) createSession(ctx context.Context, q *store.Queries, userID uuid.UUID, userAgent, ipHash string) (string, time.Time, error) {
	token, hash, err := NewSessionToken()
	if err != nil {
		return "", time.Time{}, err
	}
	expires := time.Now().UTC().Add(s.cfg.SessionTTL)
	_, err = q.CreateSession(ctx, store.CreateSessionParams{
		ID:        uuid.New(),
		UserID:    userID,
		TokenHash: hash,
		ExpiresAt: pgtype.Timestamptz{Time: expires, Valid: true},
		UserAgent: truncate(userAgent, 300),
		IpHash:    ipHash,
	})
	if err != nil {
		return "", time.Time{}, err
	}
	return token, expires, nil
}

func fromStore(user store.User) User {
	return User{
		ID:          user.ID,
		Email:       platform.TextPtr(user.Email),
		IsGuest:     user.IsGuest,
		DisplayName: user.DisplayName,
		Locale:      user.Locale,
		Timezone:    user.Timezone,
		CreatedAt:   platform.TimeValue(user.CreatedAt),
	}
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func truncate(value string, max int) string {
	if len(value) <= max {
		return value
	}
	return value[:max]
}

func (s *Service) String() string {
	return fmt.Sprintf("auth service (%s)", s.cfg.Env)
}
