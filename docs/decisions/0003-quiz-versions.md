# ADR 0003 — Immutable quiz versions

**Status:** accepted for the MVP.

## Context

The reference app replaced questions and deleted attempt answers when a quiz
was edited. Completed attempts lost their review data.

## Decision

A quiz has an identity and one or more immutable versions. Questions and
options belong to a version. Attempts reference the version they were played
against. Editing a quiz creates a new version; old attempts remain reviewable.

## Consequences

- History and XP are preserved.
- Starting a new attempt always uses the latest version.
- Storage grows with edits; acceptable for this product.
- The API exposes a `version` number and a `version_id`.
