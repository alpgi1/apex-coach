ALTER TABLE workout_templates ADD COLUMN revision BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN last_operation UUID;
ALTER TABLE body_weight_logs ADD COLUMN revision BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN last_operation UUID,
    ADD COLUMN zone VARCHAR(80);
ALTER TABLE workout_sessions ADD COLUMN skipped_targets TEXT;
CREATE INDEX IF NOT EXISTS ix_session_cursor ON workout_sessions(user_id, start_time DESC, id DESC);
