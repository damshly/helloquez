-- name: CreateQuiz :one
INSERT INTO quizzes (
    id, owner_id, title, description, source, visibility, content_hash
) VALUES (
    $1, $2, $3, $4, $5, $6, $7
) RETURNING *;

-- name: GetQuiz :one
SELECT * FROM quizzes WHERE id = $1 AND deleted_at IS NULL;

-- name: GetQuizForUser :one
SELECT * FROM quizzes
WHERE id = $1
  AND deleted_at IS NULL
  AND (visibility = 'system' OR owner_id = $2);

-- name: FindQuizByOwnerHash :one
SELECT * FROM quizzes
WHERE owner_id = $1
  AND content_hash = $2
  AND deleted_at IS NULL
ORDER BY created_at ASC
LIMIT 1;

-- name: ListVisibleQuizzes :many
SELECT
    q.id,
    q.owner_id,
    q.title,
    q.description,
    q.source,
    q.visibility,
    q.content_hash,
    q.created_at,
    q.updated_at,
    (
        SELECT count(*) FROM questions
        WHERE quiz_version_id = (
            SELECT id FROM quiz_versions v
            WHERE v.quiz_id = q.id
            ORDER BY v.version_number DESC
            LIMIT 1
        )
    )::bigint AS question_count,
    (
        SELECT count(*) FROM attempts a
        WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.status = 'completed'
    )::bigint AS completed_attempts,
    (
        SELECT coalesce(max(a.accuracy), 0) FROM attempts a
        WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.status = 'completed'
    )::float8 AS best_accuracy,
    (
        SELECT coalesce(sum(a.xp_awarded), 0) FROM attempts a
        WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.status = 'completed'
    )::bigint AS total_xp,
    (
        SELECT a.id FROM attempts a
        WHERE a.quiz_id = q.id AND a.user_id = $1 AND a.status = 'in_progress'
        LIMIT 1
    ) AS in_progress_attempt_id
FROM quizzes q
WHERE q.deleted_at IS NULL
  AND (q.visibility = 'system' OR q.owner_id = $1)
ORDER BY q.updated_at DESC, q.created_at DESC;

-- name: CreateQuizVersion :one
INSERT INTO quiz_versions (
    id, quiz_id, version_number, content_hash, title, description, schema_version
) VALUES (
    $1, $2, $3, $4, $5, $6, $7
) RETURNING *;

-- name: GetLatestQuizVersion :one
SELECT * FROM quiz_versions
WHERE quiz_id = $1
ORDER BY version_number DESC
LIMIT 1;

-- name: GetQuizVersion :one
SELECT * FROM quiz_versions WHERE id = $1;

-- name: UpdateQuizMetadata :exec
UPDATE quizzes
SET title = $2,
    description = $3,
    content_hash = $4,
    updated_at = now()
WHERE id = $1;

-- name: SoftDeleteQuiz :exec
UPDATE quizzes SET deleted_at = now(), updated_at = now() WHERE id = $1;

-- name: HardDeleteQuiz :exec
DELETE FROM quizzes WHERE id = $1;

-- name: CountQuizAttempts :one
SELECT count(*)::bigint FROM attempts WHERE quiz_id = $1;

-- name: CreateQuestion :one
INSERT INTO questions (
    id, quiz_version_id, position, source_id, type, prompt, explanation, correct_answer
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8
) RETURNING *;

-- name: CreateQuizOption :one
INSERT INTO quiz_options (
    id, question_id, position, option_ref, text, is_correct
) VALUES (
    $1, $2, $3, $4, $5, $6
) RETURNING *;

-- name: ListQuestionsForVersion :many
SELECT * FROM questions
WHERE quiz_version_id = $1
ORDER BY position;

-- name: GetQuestion :one
SELECT * FROM questions WHERE id = $1;

-- name: ListOptionsForVersion :many
SELECT o.*
FROM quiz_options o
JOIN questions q ON q.id = o.question_id
WHERE q.quiz_version_id = $1
ORDER BY o.question_id, o.position;

-- name: ListOptionsForQuestion :many
SELECT * FROM quiz_options
WHERE question_id = $1
ORDER BY position;

-- name: GetQuizOption :one
SELECT * FROM quiz_options WHERE id = $1;

-- name: GetQuizTitle :one
SELECT title FROM quizzes WHERE id = $1;
