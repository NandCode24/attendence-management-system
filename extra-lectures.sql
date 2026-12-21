-- Run once on the target Neon database before deploying this change.
-- Inherit the existing identifier types, including UUID or integer keys.
BEGIN;
CREATE TABLE extra_lectures AS
  SELECT semester_id, id AS subject_id FROM subjects WITH NO DATA;
ALTER TABLE extra_lectures
  ALTER COLUMN semester_id SET NOT NULL,
  ALTER COLUMN subject_id SET NOT NULL,
  ADD FOREIGN KEY (semester_id) REFERENCES semesters(id) ON DELETE CASCADE,
  ADD FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  ADD COLUMN id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ADD COLUMN lecture_date date NOT NULL,
  ADD COLUMN start_time time NOT NULL,
  ADD COLUMN end_time time NOT NULL,
  ADD COLUMN attended boolean NOT NULL DEFAULT false,
  ADD CHECK (start_time < end_time),
  ADD UNIQUE (semester_id, lecture_date, start_time);
COMMIT;
