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
UPDATE students SET grade = CASE WHEN school_year ~ '^[1-9]' THEN LEFT(school_year,1)::int ELSE 5 END WHERE grade IS NULL;
ALTER TABLE students ALTER COLUMN grade SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_students_guardian_email ON students(guardian_email);

ALTER TABLE students DROP CONSTRAINT IF EXISTS students_school_year_check;

-- Sessões emitidas pelo servidor, retomáveis e com correção idempotente.
CREATE TABLE IF NOT EXISTS learning_sessions (
 id UUID PRIMARY KEY, student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
 state JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days', completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sessions_student ON learning_sessions(student_id, created_at DESC);
ALTER TABLE activity_attempts ADD COLUMN IF NOT EXISTS session_id UUID REFERENCES learning_sessions(id) ON DELETE SET NULL;
ALTER TABLE activity_attempts ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);
ALTER TABLE activity_attempts ADD COLUMN IF NOT EXISTS request_id UUID;
DROP INDEX IF EXISTS idx_attempt_session_activity;
CREATE UNIQUE INDEX IF NOT EXISTS idx_attempt_session_request ON activity_attempts(session_id,request_id) WHERE session_id IS NOT NULL;

ALTER TABLE students ADD COLUMN IF NOT EXISTS auth_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE students ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS account_tokens (
 token_hash VARCHAR(64) PRIMARY KEY, student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
 purpose VARCHAR(16) NOT NULL CHECK(purpose IN ('reset','verify')), expires_at TIMESTAMPTZ NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS security_events (
 id UUID PRIMARY KEY, student_id UUID REFERENCES students(id) ON DELETE SET NULL,
 event VARCHAR(40) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_security_events_date ON security_events(created_at);

-- Resumo durável: a retenção de tentativas detalhadas não permite ganhar XP novamente.
CREATE TABLE IF NOT EXISTS student_mastery (
 student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
 activity_id VARCHAR(80) NOT NULL, mastered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(student_id,activity_id)
);
INSERT INTO student_mastery(student_id,activity_id,mastered_at)
 SELECT student_id,activity_id,MIN(attempted_at) FROM activity_attempts WHERE correct=TRUE GROUP BY student_id,activity_id
 ON CONFLICT DO NOTHING;
