-- Match optimistic revisions and replay protection used by editable plans.
ALTER TABLE exercises
    ADD COLUMN revision BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN last_operation UUID;
