package main

import (
	"context"
	"errors"
	"flag"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"helloquez/api/db"
	"helloquez/api/internal/httpapi"
	"helloquez/api/internal/platform"
	"helloquez/api/internal/quizzes"
)

func main() {
	seedOnly := flag.Bool("seed-only", false, "seed the system sample quiz and exit")
	flag.Parse()

	cfg := platform.LoadConfig()
	logger := newLogger(cfg)
	ctx := context.Background()

	pool, err := platform.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		logger.Error("database connection failed", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	if cfg.AutoMigrate {
		if err := platform.Migrate(ctx, pool, db.Migrations); err != nil {
			logger.Error("migration failed", "error", err)
			os.Exit(1)
		}
	}

	quizService := quizzes.NewService(pool)
	if cfg.SeedOnStart || *seedOnly {
		if err := quizService.SeedSystem(ctx); err != nil {
			logger.Error("seed failed", "error", err)
			os.Exit(1)
		}
	}
	if *seedOnly {
		logger.Info("seed complete")
		return
	}

	server := httpapi.NewServer(cfg, logger, pool)
	httpServer := &http.Server{
		Addr:              cfg.Addr,
		Handler:           server.Router(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	cleanupCtx, stopCleanup := context.WithCancel(ctx)
	defer stopCleanup()
	go cleanupLoop(cleanupCtx, pool, logger)

	go func() {
		logger.Info("api listening", "addr", cfg.Addr, "env", cfg.Env)
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server failed", "error", err)
			os.Exit(1)
		}
	}()

	signals := make(chan os.Signal, 1)
	signal.Notify(signals, syscall.SIGINT, syscall.SIGTERM)
	<-signals

	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
	defer cancel()
	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		logger.Error("shutdown failed", "error", err)
	}
	logger.Info("api stopped")
}

func newLogger(cfg platform.Config) *slog.Logger {
	var handler slog.Handler
	options := &slog.HandlerOptions{Level: cfg.LogLevel}
	if cfg.Env == "development" {
		handler = slog.NewTextHandler(os.Stdout, options)
	} else {
		handler = slog.NewJSONHandler(os.Stdout, options)
	}
	return slog.New(handler)
}

func cleanupLoop(ctx context.Context, pool *pgxpool.Pool, logger *slog.Logger) {
	ticker := time.NewTicker(6 * time.Hour)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if _, err := pool.Exec(ctx, `DELETE FROM users WHERE is_guest = true AND expires_at < now()`); err != nil {
				logger.Warn("guest cleanup failed", "error", err)
			}
			if _, err := pool.Exec(ctx, `DELETE FROM sessions WHERE expires_at < now() - interval '30 days'`); err != nil {
				logger.Warn("session cleanup failed", "error", err)
			}
		}
	}
}
