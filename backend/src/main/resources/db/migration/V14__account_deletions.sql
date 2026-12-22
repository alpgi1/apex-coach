-- Keep the subject only while an identity deletion is awaiting confirmation.
-- A completed receipt prevents still-valid access tokens from recreating users.
CREATE TABLE account_deletions (
    subject_digest BYTEA PRIMARY KEY,
    pending_subject TEXT UNIQUE,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attempts INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    CHECK ((pending_subject IS NULL) = (completed_at IS NOT NULL))
);
CREATE INDEX idx_pending_account_deletions ON account_deletions (next_attempt_at)
WHERE completed_at IS NULL;
