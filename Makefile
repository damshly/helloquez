SHELL := /bin/bash

API_DIR := apps/api
WEB_DIR := apps/web
DEV_SCRIPT := ./scripts/dev.sh

.PHONY: help up down start stop restart status logs api web dev test test-api test-web migrate seed openapi fmt clean

help:
	@printf "HelloQuez commands:\n"
	@printf "  %-14s %s\n" "up" "Start PostgreSQL, Go API and Next.js"
	@printf "  %-14s %s\n" "down" "Stop all development services (preserve database)"
	@printf "  %-14s %s\n" "restart" "Restart all development services"
	@printf "  %-14s %s\n" "status" "Show service health"
	@printf "  %-14s %s\n" "logs" "Follow API and web logs"
	@printf "  %-14s %s\n" "test" "Run Go tests, web typecheck and production build"
	@printf "  %-14s %s\n" "migrate" "Apply database migrations"
	@printf "  %-14s %s\n" "seed" "Seed the system sample quiz"

up start:
	@$(DEV_SCRIPT) up

down stop:
	@$(DEV_SCRIPT) down

restart:
	@$(DEV_SCRIPT) restart

status:
	@$(DEV_SCRIPT) status

logs:
	@$(DEV_SCRIPT) logs

# Individual foreground commands remain available for debugging.
api:
	cd $(API_DIR) && set -a && source .env && set +a && go run ./cmd/api

web:
	cd $(WEB_DIR) && pnpm dev

# Compatibility alias: start the complete environment.
dev: up

test: test-api test-web

test-api:
	cd $(API_DIR) && go test ./...

test-web:
	cd $(WEB_DIR) && pnpm typecheck && pnpm build

migrate:
	cd $(API_DIR) && set -a && source .env && set +a && go run ./cmd/migrate

seed:
	cd $(API_DIR) && set -a && source .env && set +a && go run ./cmd/api -seed-only

openapi:
	cd $(WEB_DIR) && pnpm openapi

fmt:
	cd $(API_DIR) && gofmt -w .
	cd $(WEB_DIR) && pnpm format

clean:
	rm -rf $(WEB_DIR)/.next
