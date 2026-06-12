-- ═══════════════════════════════════════════════════════════════════════════════
-- PersistIQ: Row Level Security Policies
-- Migration: 002_rls_policies.sql
-- ═══════════════════════════════════════════════════════════════════════════════

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;

-- ─── Helper function: get current user's role ────────────────────────────────────

CREATE OR REPLACE FUNCTION auth.user_role()
RETURNS TEXT AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION auth.is_approved()
RETURNS BOOLEAN AS $$
    SELECT is_approved FROM public.profiles WHERE id = auth.uid()
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ─── PROFILES policies ───────────────────────────────────────────────────────────

-- Users can read their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
    FOR SELECT USING (id = auth.uid());

-- Admins can read all profiles
CREATE POLICY "profiles_select_admin" ON public.profiles
    FOR SELECT USING (auth.user_role() = 'admin');

-- Admins can update any profile (for approval)
CREATE POLICY "profiles_update_admin" ON public.profiles
    FOR UPDATE USING (auth.user_role() = 'admin');

-- Users can update their own non-role fields
CREATE POLICY "profiles_update_own" ON public.profiles
    FOR UPDATE USING (id = auth.uid())
    WITH CHECK (role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- ─── STUDENTS policies ───────────────────────────────────────────────────────────

-- Teachers and admins can read all students
CREATE POLICY "students_select_staff" ON public.students
    FOR SELECT USING (
        auth.is_approved() = true AND
        auth.user_role() IN ('teacher', 'admin')
    );

-- Students can read their own record by user_id
CREATE POLICY "students_select_own" ON public.students
    FOR SELECT USING (
        auth.is_approved() = true AND
        auth.user_role() = 'student' AND
        user_id = auth.uid()
    );

-- Students can insert their own student row linked to their auth id
CREATE POLICY "students_insert_students" ON public.students
    FOR INSERT WITH CHECK (
        auth.is_approved() = true AND
        auth.user_role() = 'student' AND
        user_id = auth.uid()
    );

CREATE POLICY "students_insert_staff" ON public.students
    FOR INSERT WITH CHECK (
        auth.is_approved() = true AND
        auth.user_role() IN ('teacher', 'admin')
    );

CREATE POLICY "students_update_staff" ON public.students
    FOR UPDATE USING (
        auth.is_approved() = true AND
        auth.user_role() IN ('teacher', 'admin')
    );

CREATE POLICY "students_delete_admin" ON public.students
    FOR DELETE USING (auth.user_role() = 'admin');

-- ─── PREDICTIONS policies ─────────────────────────────────────────────────────────

-- Approved teachers/admins can read predictions
CREATE POLICY "predictions_select_staff" ON public.predictions
    FOR SELECT USING (
        auth.is_approved() = true AND
        auth.user_role() IN ('teacher', 'admin')
    );

-- Service role (backend) inserts predictions
CREATE POLICY "predictions_insert_service" ON public.predictions
    FOR INSERT WITH CHECK (auth.user_role() IN ('teacher', 'admin'));

-- Admins can delete predictions
CREATE POLICY "predictions_delete_admin" ON public.predictions
    FOR DELETE USING (auth.user_role() = 'admin');
