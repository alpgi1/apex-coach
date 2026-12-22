ALTER TABLE exercises
    ADD COLUMN archived BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN measurement VARCHAR(16) CHECK (measurement IN ('strength','body','timed','carry','cardio','assisted')),
    ADD COLUMN load_pattern VARCHAR(16) CHECK (load_pattern IN ('standard','single','sides','paired','pairedSides','alternating'));

-- Only predefined reasons, no notes, session names or device identifiers.
CREATE TABLE exercise_feedback (
    exercise_id UUID NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content_version INTEGER NOT NULL CHECK (content_version > 0),
    reason VARCHAR(20) NOT NULL CHECK (reason IN ('guide','media','measurement','missing')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (exercise_id, user_id, content_version)
);
