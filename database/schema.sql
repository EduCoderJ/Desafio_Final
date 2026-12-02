CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS students (
 id UUID PRIMARY KEY, display_name VARCHAR(100) NOT NULL, email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 school_year VARCHAR(20) NOT NULL, grade SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 9),
 school_network VARCHAR(12) NOT NULL DEFAULT 'publica' CHECK (school_network IN ('publica','privada')), city VARCHAR(100),
 subjects TEXT[] NOT NULL DEFAULT '{}', guardian_name VARCHAR(100), guardian_email VARCHAR(254), guardian_password_hash TEXT, guardian_consent BOOLEAN NOT NULL DEFAULT FALSE,
 diagnostic_answers JSONB, diagnostic_completed_at TIMESTAMPTZ, xp_total INTEGER NOT NULL DEFAULT 0, xp_week INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
 family_goal TEXT NOT NULL DEFAULT '', weekly_xp_goal INTEGER NOT NULL DEFAULT 250, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (grade > 5 OR (guardian_consent = TRUE AND guardian_name IS NOT NULL AND guardian_email IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS activity_attempts (id UUID PRIMARY KEY, student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE, activity_id VARCHAR(80) NOT NULL, topic_title VARCHAR(180) NOT NULL, subject VARCHAR(80) NOT NULL, school_year SMALLINT NOT NULL CHECK(school_year BETWEEN 1 AND 9), correct BOOLEAN NOT NULL, xp_earned INTEGER NOT NULL DEFAULT 0, attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE INDEX IF NOT EXISTS idx_attempts_student_date ON activity_attempts(student_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_guardian_email ON students(guardian_email);

-- Migração auxiliar para instalações que já possuíam a tabela students do protótipo.
ALTER TABLE students ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS grade SMALLINT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS school_network VARCHAR(12) NOT NULL DEFAULT 'publica';
ALTER TABLE students ADD COLUMN IF NOT EXISTS city VARCHAR(100);
ALTER TABLE students ADD COLUMN IF NOT EXISTS subjects TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(100);
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_email VARCHAR(254);
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_password_hash TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS diagnostic_answers JSONB;
ALTER TABLE students ADD COLUMN IF NOT EXISTS diagnostic_completed_at TIMESTAMPTZ;
UPDATE students SET grade = CASE WHEN school_year LIKE '2%' THEN 2 WHEN school_year LIKE '5%' THEN 5 ELSE 5 END WHERE grade IS NULL;
ALTER TABLE students ALTER COLUMN grade SET NOT NULL;

ALTER TABLE students DROP CONSTRAINT IF EXISTS students_school_year_check;
