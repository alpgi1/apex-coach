-- The request text, training context and conversation are never stored here.
-- Keep the completed response for a bounded retry window after a lost connection.
CREATE TABLE coach_turns (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message_id UUID NOT NULL,
    fingerprint BYTEA NOT NULL,
    lease UUID NOT NULL,
    lease_until TIMESTAMPTZ NOT NULL DEFAULT now() + interval '90 seconds',
    answer TEXT,
    tokens INTEGER,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '24 hours',
    PRIMARY KEY(user_id, message_id),
    CONSTRAINT bounded_answer CHECK (char_length(answer) <= 10000)
);
CREATE INDEX coach_turns_expiry_idx ON coach_turns(expires_at);
