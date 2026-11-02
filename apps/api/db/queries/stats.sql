-- name: GetAttemptTotals :one
SELECT
    coalesce(sum(xp_awarded) FILTER (WHERE status = 'completed'), 0)::bigint AS total_xp,
    count(*) FILTER (WHERE status = 'completed')::bigint AS completed_sessions,
    count(*) FILTER (WHERE status = 'abandoned')::bigint AS abandoned_sessions,
    coalesce(avg(accuracy) FILTER (WHERE status = 'completed'), 0)::float8 AS average_attempt_accuracy,
    (max(completed_at) FILTER (WHERE status = 'completed'))::timestamptz AS last_active_at
FROM attempts
WHERE user_id = $1;

-- name: GetAnswerTotals :one
SELECT
    count(*)::bigint AS total_answers,
    count(*) FILTER (WHERE aa.is_correct)::bigint AS correct_answers
FROM attempt_answers aa
JOIN attempts a ON a.id = aa.attempt_id
WHERE a.user_id = $1 AND a.status = 'completed';

-- name: CountVisibleQuizzes :one
SELECT count(*)::bigint
FROM quizzes
WHERE deleted_at IS NULL
  AND (visibility = 'system' OR owner_id = $1);

-- name: GetDailyActivity :many
SELECT
    completed_local_date::text AS date,
    count(*)::bigint AS attempts,
    coalesce(sum(xp_awarded), 0)::bigint AS xp
FROM attempts
WHERE user_id = $1
  AND status = 'completed'
  AND completed_local_date >= $2::date
GROUP BY completed_local_date
ORDER BY completed_local_date;

-- name: GetCompletedLocalDates :many
SELECT DISTINCT completed_local_date::text AS date
FROM attempts
WHERE user_id = $1
  AND status = 'completed'
  AND completed_local_date IS NOT NULL
ORDER BY date;

-- name: GetRecentActivity :many
SELECT
    a.id AS attempt_id,
    a.quiz_id,
    q.title AS quiz_title,
    a.correct_count,
    a.total_questions,
    a.accuracy,
    a.xp_awarded,
    a.completed_at
FROM attempts a
JOIN quizzes q ON q.id = a.quiz_id
WHERE a.user_id = $1 AND a.status = 'completed'
ORDER BY a.completed_at DESC
LIMIT $2;

-- name: GetQuizBreakdown :many
SELECT
    q.id AS quiz_id,
    q.title,
    count(a.id)::bigint AS completed_attempts,
    coalesce(max(a.accuracy), 0)::float8 AS best_accuracy,
    coalesce(sum(a.xp_awarded), 0)::bigint AS total_xp,
    max(a.completed_at)::timestamptz AS last_attempt_at
FROM quizzes q
LEFT JOIN attempts a
    ON a.quiz_id = q.id AND a.user_id = $1 AND a.status = 'completed'
WHERE q.deleted_at IS NULL
  AND (q.visibility = 'system' OR q.owner_id = $1)
GROUP BY q.id, q.title, q.updated_at
ORDER BY q.updated_at DESC;
