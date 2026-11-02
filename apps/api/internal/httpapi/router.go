package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/internal/auth"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/play"
	"helloquez/api/internal/quizzes"
	"helloquez/api/internal/reporting"
)

type Server struct {
	cfg       platform.Config
	logger    *slog.Logger
	db        *pgxpool.Pool
	auth      *auth.Service
	quizzes   *quizzes.Service
	play      *play.Service
	reporting *reporting.Service
}

func NewServer(cfg platform.Config, logger *slog.Logger, pool *pgxpool.Pool) *Server {
	quizService := quizzes.NewService(pool)
	return &Server{
		cfg:       cfg,
		logger:    logger,
		db:        pool,
		auth:      auth.NewService(pool, cfg),
		quizzes:   quizService,
		play:      play.NewService(pool, quizService),
		reporting: reporting.NewService(pool),
	}
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(requestID)
	r.Use(requestLogger(s.logger))
	r.Use(recoverPanics(s.logger))
	r.Use(cors(s.cfg.AllowedOrigins))
	r.Use(originCheck(s.cfg.AllowedOrigins, s.cfg.WebURL, s.cfg.Env != "production"))
	r.Use(s.optionalAuth)

	r.Get("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	r.Get("/readyz", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := s.db.Ping(ctx); err != nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "database unavailable"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
	})

	r.Route("/v1", func(r chi.Router) {
		r.Route("/auth", func(r chi.Router) {
			r.Post("/guest", s.handleGuest)
			r.Post("/register", s.handleRegister)
			r.Post("/login", s.handleLogin)
			r.Post("/logout", s.handleLogout)
		})

		r.Group(func(r chi.Router) {
			r.Use(s.requireAuth)
			r.Get("/me", s.handleMe)
			r.Patch("/me", s.handleUpdateMe)

			r.Get("/quizzes", s.handleListQuizzes)
			r.Post("/quizzes/validate", s.handleValidateQuiz)
			r.Post("/quizzes", s.handleImportQuiz)
			r.Post("/quizzes/design", s.handleDesignQuiz)
			r.Get("/quizzes/{quizID}", s.handleGetQuiz)
			r.Put("/quizzes/{quizID}", s.handleUpdateQuiz)
			r.Delete("/quizzes/{quizID}", s.handleDeleteQuiz)

			r.Post("/attempts", s.handleStartAttempt)
			r.Get("/attempts", s.handleListAttempts)
			r.Get("/attempts/{attemptID}", s.handleGetAttempt)
			r.Put("/attempts/{attemptID}/answers/{questionID}", s.handleSubmitAnswer)
			r.Post("/attempts/{attemptID}/complete", s.handleCompleteAttempt)
			r.Post("/attempts/{attemptID}/abandon", s.handleAbandonAttempt)
			r.Get("/attempts/{attemptID}/review", s.handleReviewAttempt)

			r.Get("/stats", s.handleStats)
		})
	})

	return r
}
