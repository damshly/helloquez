# ADR 0001 — Go modular monolith as the only database owner

**Status:** accepted for the MVP.

## Context

The reference app wrote to SQLite from Next.js Server Actions. That coupled
business rules to the web framework and made a mobile client impossible without
duplicating the rules.

## Decision

Build one Go service with domain modules (`auth`, `quizzes`, `play`,
`reporting`) and a shared platform layer. Only this service connects to
PostgreSQL. Next.js and Flutter use the REST API.

## Consequences

- One transactional boundary for each use case.
- Business rules are testable without HTTP or the web framework.
- The web and mobile clients share a single contract.
- The API becomes a deployment dependency for both clients.
