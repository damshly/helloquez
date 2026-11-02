package main

import (
	"context"
	"log/slog"
	"os"

	"helloquez/api/db"
	"helloquez/api/internal/platform"
)

func main() {
	cfg := platform.LoadConfig()
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: cfg.LogLevel}))
	ctx := context.Background()

	pool, err := platform.Connect(ctx, cfg.DatabaseURL)
	if err != nil {
		logger.Error("database connection failed", "error", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := platform.Migrate(ctx, pool, db.Migrations); err != nil {
		logger.Error("migration failed", "error", err)
		os.Exit(1)
	}
	logger.Info("migrations applied")
}
