# Functional reference and MVP scope

The old `soso` project is a behavioral reference only. The Go implementation
preserves the rules below; it does not reuse the old Next.js/SQLite code.

## Preserved from the reference

### Quiz document

- `schemaVersion: 1`
- 1–100 questions
- Title 1–120 characters, description ≤1000
- Prompt ≤1000, explanation ≤1000, option text ≤300
- 2–8 options per multiple-choice question
- IDs `^[A-Za-z0-9_-]{1,64}$`, unique within their scope
- Unknown keys rejected
- Maximum 512 KB UTF-8 import
- Up to 100 reported problems
- Server re-validates every document

### Scoring

```text
accuracy = correct / total            (0 when total is 0)
xp       = 10 + 5 * correct + bonus
bonus    = 25 at 100%, 15 at >=80%, 5 at >=50%, 0 below 50%
```

XP is stored once on the attempt at completion. Repeating completion never
awards it twice.

### Attempts

- One open attempt per user and quiz.
- Starting again resumes the open attempt.
- First answer wins; repeated submissions return the stored answer.
- Completing requires every question to be answered.
- Abandoning is only allowed while in progress; completed attempts cannot be
  abandoned.
- Results and review are scoped to the owner.

### Content hash

SHA-256 over a stable canonical document including title, description,
questions, options, answer key, and ordering. Duplicate imports return the
existing quiz unless the caller explicitly asks for a copy.

## Changed deliberately

| Reference | New MVP | Reason |
|---|---|---|
| SQLite / Drizzle | PostgreSQL / pgx + sqlc | Required target, multi-user safety |
| Supabase Auth | Opaque sessions + Argon2id | Independent auth, web/mobile fit |
| Next.js Server Actions write directly | Go REST API | One owner for business rules |
| In-place quiz edits | Immutable quiz versions | Preserve result review |
| Global stats | Per-user stats | Multi-user correctness |
| `user_id NULL` guests | Anonymous user rows | Guest isolation and upgrade |
| Server-local streaks | User timezone at completion | Deterministic calendar days |
| Supabase email flows | Deferred | MVP auth is password sessions |

## MVP scope

Implemented: guest access, email/password accounts, sessions, library, JSON
import and validation, designer, quiz engine, results, XP, stats, English and
Arabic with RTL.

Deferred: email verification delivery, password reset delivery, Google OAuth,
Flutter implementation, offline sync, sharing, leaderboards, admin tooling.
