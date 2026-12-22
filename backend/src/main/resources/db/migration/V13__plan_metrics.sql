ALTER TABLE template_exercises
  ADD COLUMN target_duration_sec INTEGER CHECK (target_duration_sec BETWEEN 1 AND 604800),
  ADD COLUMN target_distance_m NUMERIC(12,3) CHECK (target_distance_m > 0);
