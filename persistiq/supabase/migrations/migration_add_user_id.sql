-- ════════════════════════════════════════════════════════════════════════════
-- PersistIQ Migration: Link students table to auth users
-- Run this in: Supabase Dashboard → SQL Editor → Run
-- ════════════════════════════════════════════════════════════════════════════

-- 1. Add user_id column so each student row is linked to one auth user
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 2. Index for fast lookup by user_id (used when student loads their own profile)
CREATE INDEX IF NOT EXISTS idx_students_user_id
  ON public.students(user_id);

-- 3. Unique constraint — one student row per auth user
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_user_id_unique
  ON public.students(user_id)
  WHERE user_id IS NOT NULL;

-- 4. RLS policy — let students read ONLY their own row
--    (teachers/admins already have full access via existing policies)
DROP POLICY IF EXISTS "students_select_own" ON public.students;
CREATE POLICY "students_select_own" ON public.students
  FOR SELECT
  USING (user_id = auth.uid());

-- 5. Let students INSERT their own onboarding row
DROP POLICY IF EXISTS "students_insert_own" ON public.students;
CREATE POLICY "students_insert_own" ON public.students
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- 6. Let students UPDATE their own row (only before verification)
--    After is_verified=true they cannot change their own data
DROP POLICY IF EXISTS "students_update_own" ON public.students;
CREATE POLICY "students_update_own" ON public.students
  FOR UPDATE
  USING (user_id = auth.uid() AND is_verified = false)
  WITH CHECK (user_id = auth.uid());

-- ════════════════════════════════════════════════════════════════════════════
-- Done. Your students table now has:
--   user_id        → links to profiles.id (the logged-in user)
--   is_verified    → false by default, toggled true by admin/teacher
-- ════════════════════════════════════════════════════════════════════════════
