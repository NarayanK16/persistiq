-- ═══════════════════════════════════════════════════════════════════════════════
-- PersistIQ: Initial Database Schema
-- Migration: 001_initial_schema.sql
-- ═══════════════════════════════════════════════════════════════════════════════

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── TABLE: profiles ─────────────────────────────────────────────────────────────
-- Extends Supabase auth.users with role and approval status.
-- is_approved = false by default — Admin (Narayan) must manually approve.

CREATE TABLE IF NOT EXISTS public.profiles (
    id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email           TEXT NOT NULL,
    full_name       TEXT,
    role            TEXT NOT NULL DEFAULT 'student'
                    CHECK (role IN ('student', 'teacher', 'admin')),
    is_approved     BOOLEAN NOT NULL DEFAULT false,
    avatar_url      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.profiles IS 'Extended user profiles with role-based access control.';
COMMENT ON COLUMN public.profiles.is_approved IS 'Manual approval gate — toggled by Admin (Narayan) only.';
COMMENT ON COLUMN public.profiles.role IS 'User role: student | teacher | admin';

-- ─── TABLE: students ─────────────────────────────────────────────────────────────
-- Core student demographic and academic performance data.

CREATE TABLE IF NOT EXISTS public.students (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name                    TEXT NOT NULL,
    age                     INTEGER NOT NULL CHECK (age BETWEEN 5 AND 25),
    grade                   TEXT,
    gender                  TEXT CHECK (gender IN ('Male', 'Female', 'Non-binary', 'Prefer not to say')),

    -- Academic Metrics
    attendance_rate         NUMERIC(5,2) NOT NULL DEFAULT 75.00 CHECK (attendance_rate BETWEEN 0 AND 100),
    exam_score              NUMERIC(5,2) NOT NULL DEFAULT 60.00 CHECK (exam_score BETWEEN 0 AND 100),
    assignment_completion   NUMERIC(5,2) NOT NULL DEFAULT 70.00 CHECK (assignment_completion BETWEEN 0 AND 100),
    participation_score     NUMERIC(5,2) NOT NULL DEFAULT 60.00 CHECK (participation_score BETWEEN 0 AND 100),
    num_absences            INTEGER NOT NULL DEFAULT 0 CHECK (num_absences >= 0),
    failed_subjects         INTEGER NOT NULL DEFAULT 0 CHECK (failed_subjects >= 0),
    study_hours_per_week    NUMERIC(5,2) DEFAULT 10.00 CHECK (study_hours_per_week >= 0),

    -- Socioeconomic Factors
    socioeconomic_index     NUMERIC(5,2) DEFAULT 50.00 CHECK (socioeconomic_index BETWEEN 0 AND 100),
    distance_from_school    NUMERIC(6,2) DEFAULT 5.00 CHECK (distance_from_school >= 0),

    -- Relations
    teacher_id              UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    user_id                 UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email                   TEXT,

    -- Metadata
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.students IS 'Student demographic and academic performance records.';

-- ─── TABLE: predictions ──────────────────────────────────────────────────────────
-- Stores history of ML risk assessments linked to student IDs.

CREATE TABLE IF NOT EXISTS public.predictions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id          UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    predicted_by        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,

    -- ML Outputs
    risk_level          TEXT NOT NULL CHECK (risk_level IN ('High', 'Medium', 'Low')),
    risk_badge          TEXT NOT NULL,
    dropout_probability NUMERIC(6,4) NOT NULL CHECK (dropout_probability BETWEEN 0 AND 100),
    engagement_score    NUMERIC(6,2) NOT NULL,
    model_used          TEXT NOT NULL,
    confidence          TEXT DEFAULT 'Moderate' CHECK (confidence IN ('High', 'Moderate', 'Low')),

    -- Intervention JSON array
    interventions       JSONB DEFAULT '[]'::jsonb,

    -- Metadata
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.predictions IS 'Historical record of ML dropout risk predictions.';

-- ─── INDEXES ─────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_approved ON public.profiles(is_approved);
CREATE INDEX IF NOT EXISTS idx_students_teacher ON public.students(teacher_id);
CREATE INDEX IF NOT EXISTS idx_predictions_student ON public.predictions(student_id);
CREATE INDEX IF NOT EXISTS idx_predictions_risk_level ON public.predictions(risk_level);
CREATE INDEX IF NOT EXISTS idx_predictions_created_at ON public.predictions(created_at DESC);

-- ─── UPDATED_AT TRIGGER ───────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_students_updated_at
    BEFORE UPDATE ON public.students
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── AUTO-CREATE PROFILE ON SIGNUP ───────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role, is_approved)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'role', 'student'),
        false  -- ← All new users blocked until Admin approves
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── TABLE: audit_logs ──────────────────────────────────────────────────────────
-- Tracks all changes to student data for compliance and debugging.

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    action          TEXT NOT NULL,  -- e.g., 'student_update', 'student_create'
    actor_id        UUID REFERENCES auth.users(id),
    actor_email     TEXT,
    actor_role      TEXT,
    target_id       UUID,  -- student_id or other entity ID
    target_type     TEXT,  -- 'student', 'profile', etc.
    details         JSONB, -- {fields_updated: [...], old_values: {...}, new_values: {...}}
    ip_address      INET,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.audit_logs IS 'Audit trail for all data modifications.';
COMMENT ON COLUMN public.audit_logs.details IS 'JSON details of the change (fields, old/new values).';

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS: Only admins can view audit logs
CREATE POLICY "Audit logs viewable by admins only" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'admin'
            AND profiles.is_approved = true
        )
    );

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs USING btree (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON public.audit_logs USING btree (target_id, target_type);
