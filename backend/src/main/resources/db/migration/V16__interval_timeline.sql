-- Positive milliseconds are active. Negative milliseconds are pauses.
-- Old/manual sets have no trace, even when a total duration is present.
ALTER TABLE workout_sets ADD COLUMN interval_timeline TEXT;
