# ADR 0005 — No backend-for-frontend

**Status:** accepted for the MVP.

## Context

A BFF could hide the API and manage cookies, but it would duplicate session
handling and become a second API. The same API already serves mobile.

## Decision

Serve the web and API on the same origin behind Caddy. The browser calls
`/api/v1/*`; Caddy strips `/api` and proxies to the Go API. Server Components
call the API over the private network and forward the session cookie.

## Consequences

- No CORS and no cross-origin cookie problems.
- Cookies stay httpOnly and first-party.
- Next.js stays a presentation layer; business rules remain in Go.
- The API must be reachable by the web container on the private network.
