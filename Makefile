SHELL := /bin/bash

API_DIR := apps/api
WEB_DIR := apps/web
API_URL := http://127.0.0.1:8090

.PHONY: help api web dev test test-api test-web migrate seed openapi fmt clean

help:
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\n", $$1, $$2}'

api: ## Run the Go API on :8090
	cd $(API_DIR) && go run ./cmd/api

web: ## Run the Next.js app on :3010
	cd $(WEB_DIR) && pnpm dev

dev: ## Start PostgreSQL, then print the two commands to run
	docker compose -f infrastructure/compose/compose.dev.yml up -d postgres
	@echo "PostgreSQL is ready. Run 'make api' and 'make web' in separate terminals."

test: test-api test-web ## Run all checks

test-api: ## Go unit and integration tests
	cd $(API_DIR) && go test ./...

test-web: ## Web typecheck and production build
	cd $(WEB_DIR) && pnpm typecheck && pnpm build

migrate: ## Apply database migrations
	cd $(API_DIR) && go run ./cmd/migrate

seed: ## Seed the system sample quiz
	cd $(API_DIR) && go run ./cmd/api -seed-only

openapi: ## Regenerate web API types from the OpenAPI contract
	cd $(WEB_DIR) && pnpm openapi

fmt: ## Format Go and TypeScript
	cd $(API_DIR) && gofmt -w .
	cd $(WEB_DIR) && pnpm format

clean:
	rm -rf $(WEB_DIR)/.next $(WEB_DIR)/node_modules
