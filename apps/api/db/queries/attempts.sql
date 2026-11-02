-- name: CreateAttempt :one
INSERT INTO attempts (
    id, user_id, quiz_id, quiz_version_id, status, total_questions,
    started_at, last_activity_at, client_created_at
) VALUES (
    $1, $2, $3, $4, 'in_progress', $5, now(), now(), $6
) RETURNING *;

-- name: GetAttempt :one
SELECT * FROM attempts WHERE id = $1;

-- name: LockAttempt :one
SELECT * FROM attempts WHERE id = $1 FOR UPDATE;

-- name: GetOpenAttempt :one
SELECT * FROM attempts
WHERE user_id = $1 AND quiz_id = $2 AND status = 'in_progress'
LIMIT 1;

-- name: ListAttemptsForUser :many
SELECT a.*, q.title AS quiz_title
FROM attempts a
JOIN quizzes q ON q.id = a.quiz_id
WHERE a.user_id = $1
ORDER BY a.started_at DESC
LIMIT $2;

-- name: ListCompletedAttemptsForUser :many
SELECT a.*, q.title AS quiz_title
FROM attempts a
JOIN quizzes q ON q.id = a.quiz_id
WHERE a.user_id = $1 AND a.status = 'completed'
ORDER BY a.completed_at DESC
LIMIT $2;

-- name: SubmitAnswer :one
INSERT INTO attempt_answers (
    attempt_id, question_id, selected_option_id, selected_answer,
    is_correct, answered_at, client_answered_at
) VALUES (
    $1, $2, $3, $4, $5, now(), $6
)
ON CONFLICT (attempt_id, question_id) DO NOTHING
RETURNING *;

-- name: GetAnswer :one
SELECT * FROM attempt_answers
WHERE attempt_id = $1 AND question_id = $2;

-- name: ListAnswers :many
SELECT * FROM attempt_answers
WHERE attempt_id = $1
ORDER BY answered_at;

-- name: CountAnswers :one
SELECT count(*)::bigint FROM attempt_answers WHERE attempt_id = $1;

-- name: CountCorrectAnswers :one
SELECT count(*)::bigint FROM attempt_answers
WHERE attempt_id = $1 AND is_correct = true;

-- name: UpdateAttemptActivity :exec
UPDATE attempts SET last_activity_at = now() WHERE id = $1;

-- name: CompleteAttempt :one
UPDATE attempts
SET status = 'completed',
    correct_count = $2,
    accuracy = $3,
    xp_awarded = $4,
    completed_at = now(),
    completed_local_date = $5::date,
    last_activity_at = now(),
    client_completed_at = $6
WHERE id = $1 AND status = 'in_progress'
RETURNING *;

-- name: AbandonAttempt :exec
UPDATE attempts
SET status = 'abandoned', last_activity_at = now()
WHERE id = $1 AND status = 'in_progress';

-- name: DeleteAttemptAnswers :exec
DELETE FROM attempt_answers WHERE attempt_id = $1;

-- name: CountOpenAttempts :one
SELECT count(*)::bigint FROM attempts
WHERE user_id = $1 AND quiz_id = $2 AND status = 'in_progress';
