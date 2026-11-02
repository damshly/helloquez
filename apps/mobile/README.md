# HelloQuez mobile

This directory reserves the Flutter client in the monorepo. The actual
offline-first implementation is deferred until the web MVP and REST contract
are stable.

Planned integration, already reflected in the API contract:

- Opaque bearer sessions stored in `flutter_secure_storage`.
- Client-generated attempt UUIDs for idempotent sync.
- `PUT /v1/attempts/{id}/answers/{questionId}` first-answer-wins semantics.
- Cached answer keys for offline correctness, with the Go API remaining the
  authority for XP, accuracy and streaks.
- A local Drift database and outbox, replayed on app start, foreground and
  completion.

Do not add a second source of business rules here. The API owns scoring and
attempt lifecycle.
