# HelloQuez

Turn practice into quests.

HelloQuez is a bilingual (English / Arabic) learning app. Learners import or
build quizzes, play them one question at a time, and keep XP, streaks and
session history in a PostgreSQL database.

This repository is a working MVP of the next-generation architecture:

- **Web:** Next.js + TypeScript
- **API:** Go modular monolith (Chi, pgx, sqlc)
- **Database:** PostgreSQL
- **Mobile:** Flutter placeholder, deferred
- **Contract:** OpenAPI 3.1

The old `soso` project is the functional reference. Its business rules are
implemented here in Go; its Next.js/SQLite implementation is not reused.

## Quick start

Start the complete local development environment with one command:

```bash
make up
```

This starts PostgreSQL, the Go API on `:8090`, and Next.js on `:3010`. On first run, missing local environment files are copied from their `.env.example` templates; no packages are installed automatically.

```bash
make status    # Check services
make logs      # Follow API and web logs
make restart   # Restart the complete environment
make down      # Stop services without deleting PostgreSQL data
```

Open <http://127.0.0.1:3010>. The old foreground commands `make api` and `make web` remain available for debugging, but should not be run alongside `make up`.

### Open it from your phone or another computer

Both development servers bind to all interfaces. Find this machine's LAN
address:

```bash
ip -4 addr show scope global | grep 'inet '
```

Then open `http://<your-lan-ip>:3010` on a device connected to the same
router. The Go API accepts development requests from loopback and private
network origins; production still uses an exact origin allowlist.

This is a development server over plain HTTP. Only do this on a network you
trust. The session cookie is httpOnly but is not marked `Secure` until
`HQ_SECURE_COOKIE=true` is used behind HTTPS.

The API applies database migrations on start in development. In production,
run `cmd/migrate` as a separate deploy step.

## Repository layout

```text
apps/api       Go API, migrations and sqlc queries
apps/web       Next.js application
apps/mobile    Flutter placeholder (deferred)
contracts      OpenAPI source of truth
infrastructure Docker, Caddy, PostgreSQL helpers
docs           Architecture, decisions and product notes
scripts        Developer helpers
```

## Commands

```bash
make test        # Go tests + web typecheck
make test-api    # Go unit and integration tests
make test-web    # Next.js typecheck and build
make migrate     # apply database migrations
make seed        # seed the system sample quiz
make openapi     # regenerate TypeScript API types
```

## Environment

Copy the examples and adjust if needed:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

The defaults work with the development Compose file:

```text
HQ_DATABASE_URL=postgres://helloquez:helloquez@127.0.0.1:5432/helloquez?sslmode=disable
API_INTERNAL_URL=http://127.0.0.1:8090
```

## MVP scope

Implemented: guest access, email/password accounts, opaque sessions, quiz
library, JSON import and validation, quiz designer, quiz engine, results,
server-authoritative XP, streaks, dashboard statistics, English/Arabic with
RTL/LTR.

Deferred: email verification and password reset delivery, Google OAuth,
Flutter implementation, offline sync, quiz sharing, leaderboards.

## Data safety

The `soso` project is read-only reference material. This repository never
imports its code or connects to its SQLite database.
