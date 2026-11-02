# ADR 0004 — OpenAPI 3.1 as the shared contract

**Status:** accepted for the MVP.

## Context

Two clients (web and mobile) consume the same API. Hand-written types drift.

## Decision

Keep the canonical contract in `contracts/openapi/helloquez.v1.yaml`. Generate
TypeScript types with `openapi-typescript`; use the same document to generate a
Dart client when the Flutter work starts.

## Consequences

- The contract is reviewable independently of the implementation.
- Breaking changes are visible in one file.
- Generated code must be regenerated when the contract changes.
