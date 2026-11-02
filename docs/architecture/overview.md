# Architecture overview

## Runtime topology

```text
Browser / Flutter
        │
        ▼
Caddy (TLS, compression, security headers)
   ├── /api/*  → Go API :8090
   └── /*      → Next.js :3010
                      │
                      └── Go API (server-side rendering calls)

Go API ── private network ── PostgreSQL
```

The Go API is the only application-level database owner. Next.js and Flutter
never connect to PostgreSQL.

## Applications

### `apps/api`

A modular monolith:

```text
cmd/api             composition root, HTTP server, cleanup worker
cmd/migrate         explicit migration runner
internal/auth       users, opaque sessions, password hashing
internal/quizzes    import, validation, quiz versions
internal/play       attempts, answers, completion, scoring
internal/reporting  read-only stats and streak projections
internal/httpapi    router, middleware, Problem responses
internal/platform   config, pgx pool, migrations, errors
internal/store      sqlc-generated queries
internal/domain     pure validation, scoring, streak and hash rules
db/migrations       forward-only SQL
db/queries          sqlc sources
```

Business rules live in Go. Reporting is the only module allowed to read across
module tables, and it never writes.

### `apps/web`

Next.js App Router. Server Components fetch the API with the incoming session
cookie; client components call the same-origin `/api` path. There is no BFF:
Next.js is a presentation client, not a second API.

### `apps/mobile`

Flutter placeholder. Offline-first playback and the sync outbox are deferred.
The API contract already includes client-generated attempt ids and idempotent
answer/completion writes.

## Authentication

Opaque, server-side sessions:

- Web: `hq_session` httpOnly, SameSite=Lax cookie.
- Mobile: the same opaque token as a Bearer token in secure storage.
- Only a SHA-256 hash of the token is stored in `sessions`.
- Argon2id password hashes.
- Guest principals are anonymous `users` rows; signing up upgrades the row in
  place and keeps the guest's attempts.

No JWT and no Supabase dependency.

## Data model

- `users`, `sessions`
- `quizzes`, `quiz_versions`, `questions`, `quiz_options`
- `attempts`, `attempt_answers`
- `system_settings`

`attempts` pin a `quiz_version_id`. Editing a quiz creates a new version, so
old results remain reviewable. Completed attempts keep their XP exactly once.

## API

The source of truth is [`contracts/openapi/helloquez.v1.yaml`](../../contracts/openapi/helloquez.v1.yaml).
Errors use a stable `{ error: { code, message, fields, issues } }` envelope.
All endpoints are versioned under `/v1`.

## Deployment

- Development: PostgreSQL container + Go/Next running on the host.
- Production: `infrastructure/compose/compose.prod.yml` with Postgres, a
  one-shot migration service, API, web and Caddy.
- Migrations are explicit; the API does not auto-migrate in production.
- Backups: `pg_dump` plus WAL/PITR where available; restore must be rehearsed.
