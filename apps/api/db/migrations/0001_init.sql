-- HelloQuez MVP schema.
-- All application data lives in one PostgreSQL schema. Module ownership is
-- enforced in Go; the database is the single source of truth.

CREATE TABLE users (
    id uuid PRIMARY KEY,
    email text,
    password_hash text,
    is_guest boolean NOT NULL DEFAULT false,
    email_verified_at timestamptz,
    display_name text NOT NULL DEFAULT '',
    locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'ar')),
    timezone text NOT NULL DEFAULT 'UTC',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz,
    CHECK (is_guest OR (email IS NOT NULL AND password_hash IS NOT NULL)),
    CHECK (NOT is_guest OR expires_at IS NOT NULL)
);

CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email)) WHERE email IS NOT NULL;
CREATE INDEX users_guest_expiry_idx ON users (expires_at) WHERE is_guest;

CREATE TABLE sessions (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_used_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    user_agent text NOT NULL DEFAULT '',
    ip_hash text NOT NULL DEFAULT ''
);

CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expiry_idx ON sessions (expires_at);

CREATE TABLE email_tokens (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
    token_hash bytea NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE quizzes (
    id uuid PRIMARY KEY,
    owner_id uuid REFERENCES users(id) ON DELETE CASCADE,
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    source text NOT NULL CHECK (source IN ('system', 'import', 'designed')),
    visibility text NOT NULL CHECK (visibility IN ('system', 'private')),
    content_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    CHECK ((visibility = 'system' AND owner_id IS NULL) OR (visibility = 'private' AND owner_id IS NOT NULL))
);

CREATE INDEX quizzes_owner_idx ON quizzes (owner_id, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX quizzes_visible_idx ON quizzes (visibility, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX quizzes_content_hash_idx ON quizzes (content_hash);

CREATE TABLE quiz_versions (
    id uuid PRIMARY KEY,
    quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    version_number integer NOT NULL CHECK (version_number > 0),
    content_hash text NOT NULL,
    title text NOT NULL,
    description text NOT NULL DEFAULT '',
    schema_version integer NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (quiz_id, version_number),
    UNIQUE (quiz_id, id)
);

CREATE TABLE questions (
    id uuid PRIMARY KEY,
    quiz_version_id uuid NOT NULL REFERENCES quiz_versions(id) ON DELETE CASCADE,
    position integer NOT NULL CHECK (position >= 0),
    source_id text NOT NULL,
    type text NOT NULL CHECK (type IN ('multiple_choice', 'true_false')),
    prompt text NOT NULL,
    explanation text,
    correct_answer boolean,
    UNIQUE (quiz_version_id, position),
    UNIQUE (quiz_version_id, source_id),
    CHECK (
        (type = 'multiple_choice' AND correct_answer IS NULL)
        OR (type = 'true_false' AND correct_answer IS NOT NULL)
    )
);

CREATE TABLE quiz_options (
    id uuid PRIMARY KEY,
    question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    position integer NOT NULL CHECK (position >= 0),
    option_ref text NOT NULL,
    text text NOT NULL,
    is_correct boolean NOT NULL DEFAULT false,
    UNIQUE (question_id, position),
    UNIQUE (question_id, option_ref)
);

CREATE UNIQUE INDEX quiz_options_one_correct_idx ON quiz_options (question_id) WHERE is_correct;

CREATE TABLE attempts (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    quiz_id uuid NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    quiz_version_id uuid NOT NULL,
    status text NOT NULL CHECK (status IN ('in_progress', 'completed', 'abandoned')),
    total_questions integer NOT NULL CHECK (total_questions > 0),
    correct_count integer NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
    accuracy double precision NOT NULL DEFAULT 0 CHECK (accuracy >= 0 AND accuracy <= 1),
    xp_awarded integer NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
    started_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,
    completed_local_date date,
    last_activity_at timestamptz NOT NULL DEFAULT now(),
    client_created_at timestamptz,
    client_completed_at timestamptz,
    CHECK (correct_count <= total_questions),
    CHECK (
        (status = 'completed' AND completed_at IS NOT NULL AND completed_local_date IS NOT NULL)
        OR status <> 'completed'
    ),
    FOREIGN KEY (quiz_id, quiz_version_id) REFERENCES quiz_versions(quiz_id, id)
);

CREATE UNIQUE INDEX attempts_open_unique_idx ON attempts (user_id, quiz_id) WHERE status = 'in_progress';
CREATE INDEX attempts_user_completed_idx ON attempts (user_id, completed_at DESC) WHERE status = 'completed';
CREATE INDEX attempts_user_local_date_idx ON attempts (user_id, completed_local_date) WHERE status = 'completed';
CREATE INDEX attempts_quiz_idx ON attempts (quiz_id);
CREATE INDEX attempts_status_idx ON attempts (status);

CREATE TABLE attempt_answers (
    attempt_id uuid NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
    question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_option_id uuid REFERENCES quiz_options(id),
    selected_answer boolean,
    is_correct boolean NOT NULL,
    answered_at timestamptz NOT NULL DEFAULT now(),
    client_answered_at timestamptz,
    PRIMARY KEY (attempt_id, question_id),
    CHECK (
        (selected_option_id IS NOT NULL AND selected_answer IS NULL)
        OR (selected_option_id IS NULL AND selected_answer IS NOT NULL)
    )
);

CREATE INDEX attempt_answers_attempt_idx ON attempt_answers (attempt_id);

CREATE TABLE system_settings (
    key text PRIMARY KEY,
    value text NOT NULL
);
