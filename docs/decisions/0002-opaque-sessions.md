# ADR 0002 — Opaque sessions instead of JWT

**Status:** accepted for the MVP.

## Context

The product needs web and mobile authentication, immediate revocation, guest
principals, and no Supabase dependency. The API is a single monolith, so
stateless JWT validation has little operational benefit.

## Decision

Use opaque 256-bit session tokens. Store only a SHA-256 hash in `sessions`.
Web receives an httpOnly `hq_session` cookie; mobile stores the token in secure
storage and sends it as a Bearer token. Sessions are revoked on logout and can
be listed/rotated later.

## Consequences

- Logout is immediate and reliable.
- Every authenticated request performs one indexed session lookup.
- No signing-key rotation and no token contents exposed to clients.
- Future third-party integrations can add JWT separately if needed.
