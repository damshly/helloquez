package platform

import (
	"log/slog"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Addr            string
	DatabaseURL     string
	Env             string
	SessionCookie   string
	SessionTTL      time.Duration
	GuestTTL        time.Duration
	AutoMigrate     bool
	SeedOnStart     bool
	SecureCookie    bool
	WebURL          string
	LogLevel        slog.Level
	AllowedOrigins  []string
	ShutdownTimeout time.Duration
}

func LoadConfig() Config {
	env := envString("HQ_ENV", "development")
	cfg := Config{
		Addr:            envString("HQ_ADDR", ":8090"),
		DatabaseURL:     envString("HQ_DATABASE_URL", "postgres://helloquez:helloquez@127.0.0.1:5432/helloquez?sslmode=disable"),
		Env:             env,
		SessionCookie:   envString("HQ_SESSION_COOKIE", "hq_session"),
		SessionTTL:      envDuration("HQ_SESSION_TTL", 30*24*time.Hour),
		GuestTTL:        envDuration("HQ_GUEST_TTL", 30*24*time.Hour),
		AutoMigrate:     envBool("HQ_AUTO_MIGRATE", env == "development"),
		SeedOnStart:     envBool("HQ_SEED_ON_START", env == "development"),
		SecureCookie:    envBool("HQ_SECURE_COOKIE", env == "production"),
		WebURL:          envString("HQ_WEB_URL", "http://127.0.0.1:3010"),
		LogLevel:        parseLevel(envString("HQ_LOG_LEVEL", "info")),
		ShutdownTimeout: 10 * time.Second,
	}
	if origins := envString("HQ_ALLOWED_ORIGINS", ""); origins != "" {
		for _, origin := range strings.Split(origins, ",") {
			if trimmed := strings.TrimSpace(origin); trimmed != "" {
				cfg.AllowedOrigins = append(cfg.AllowedOrigins, trimmed)
			}
		}
	}
	return cfg
}

func envString(key, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(key)); value != "" {
		return value
	}
	return fallback
}

func envDuration(key string, fallback time.Duration) time.Duration {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}
	parsed, err := time.ParseDuration(value)
	if err != nil {
		return fallback
	}
	return parsed
}

func envBool(key string, fallback bool) bool {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}
	parsed, err := strconv.ParseBool(value)
	if err != nil {
		return fallback
	}
	return parsed
}

func parseLevel(value string) slog.Level {
	switch strings.ToLower(value) {
	case "debug":
		return slog.LevelDebug
	case "warn":
		return slog.LevelWarn
	case "error":
		return slog.LevelError
	default:
		return slog.LevelInfo
	}
}
