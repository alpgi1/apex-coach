ALTER TABLE workout_sessions ADD COLUMN client_id UUID,
    ADD CONSTRAINT session_client_key UNIQUE(user_id, client_id),
    ALTER COLUMN volume_kg TYPE NUMERIC(15,5);
ALTER TABLE workout_templates ADD COLUMN client_id UUID,
    ADD CONSTRAINT template_client_key UNIQUE(user_id, client_id);
ALTER TABLE exercise_logs ADD COLUMN plan_target TEXT;
ALTER TABLE workout_sets ALTER COLUMN weight_kg TYPE NUMERIC(10,5),
    ADD COLUMN kind VARCHAR(255), ADD COLUMN unit VARCHAR(255), ADD COLUMN load_mode VARCHAR(255),
    ADD COLUMN duration_sec INTEGER, ADD COLUMN distance_m NUMERIC(12,3),
    ADD COLUMN assistance_kg NUMERIC(10,5), ADD COLUMN left_reps INTEGER, ADD COLUMN right_reps INTEGER,
    ADD COLUMN rounds INTEGER;
ALTER TABLE template_exercises ALTER COLUMN target_weight_kg TYPE NUMERIC(10,5);
CREATE TABLE sync_deletions (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, remote_id UUID NOT NULL, client_id UUID,
    deleted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id,kind,remote_id)
);
CREATE INDEX deletion_client_key ON sync_deletions(user_id,kind,client_id);

INSERT INTO exercises(id,name,primary_muscle_group,equipment,category,ideal_reps_min,ideal_reps_max,is_bilateral)
VALUES
('a2000000-0000-4000-8000-000000000001','Running','FULL_BODY','BODYWEIGHT','ACCESSORY',1,1,true),
('a2000000-0000-4000-8000-000000000002','Treadmill','FULL_BODY','MACHINE','ACCESSORY',1,1,true),
('a2000000-0000-4000-8000-000000000003','Cycling','LEGS','MACHINE','ACCESSORY',1,1,true),
('a2000000-0000-4000-8000-000000000004','Walking','FULL_BODY','BODYWEIGHT','ACCESSORY',1,1,true),
('a2000000-0000-4000-8000-000000000005','Rowing Machine','FULL_BODY','MACHINE','ACCESSORY',1,1,true),
('a2000000-0000-4000-8000-000000000006','Dumbbell Lunge','LEGS','DUMBBELL','COMPOUND',6,12,false);
