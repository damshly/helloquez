-- name: CreateUser :one
INSERT INTO users (
    id, email, password_hash, is_guest, display_name, locale, timezone,
    expires_at, email_verified_at
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8, $9
) RETURNING *;

-- name: GetUserByID :one
SELECT * FROM users WHERE id = $1;

-- name: GetUserByEmail :one
SELECT * FROM users
WHERE email IS NOT NULL AND lower(email) = lower($1);

-- name: UpdateUserProfile :one
UPDATE users
SET display_name = $2,
    locale = $3,
    timezone = $4,
    updated_at = now()
WHERE id = $1
RETURNING *;

-- name: UpgradeGuest :one
UPDATE users
SET email = $2,
    password_hash = $3,
    is_guest = false,
    email_verified_at = now(),
    expires_at = NULL,
    display_name = CASE WHEN $4 = '' THEN display_name ELSE $4 END,
    locale = $5,
    timezone = $6,
    updated_at = now()
WHERE id = $1 AND is_guest = true
RETURNING *;

-- name: DeleteExpiredGuests :exec
DELETE FROM users
WHERE is_guest = true AND expires_at < now();
