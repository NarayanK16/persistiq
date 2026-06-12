-- ═══════════════════════════════════════════════════════════════════════════════
-- PersistIQ: Seed Data — Sample Students & Admin Profile
-- Migration: 003_seed_data.sql
-- Run this AFTER creating the admin user in Supabase Auth dashboard.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─── Manually approve Admin (Narayan) ────────────────────────────────────────────
-- After you create the admin account via Supabase Auth > Users > Create User,
-- run this to grant admin role and approval:
--
-- UPDATE public.profiles
-- SET role = 'admin', is_approved = true
-- WHERE email = 'narayan@persistiq.edu';

-- ─── Sample Students ─────────────────────────────────────────────────────────────

INSERT INTO public.students (
    name, age, grade, gender,
    attendance_rate, exam_score, assignment_completion, participation_score,
    num_absences, failed_subjects, socioeconomic_index, distance_from_school, study_hours_per_week
) VALUES
    -- High Risk Students
    ('Priya Sharma',        16, '10th', 'Female', 42.0, 38.5, 35.0, 40.0, 48, 3, 22.0, 18.5, 4.0),
    ('Rahul Mehta',         17, '11th', 'Male',   48.5, 44.0, 42.0, 38.5, 41, 2, 28.0, 22.0, 5.5),
    ('Arjun Nair',          15, '9th',  'Male',   51.0, 40.0, 38.5, 42.0, 38, 3, 19.0, 31.0, 3.5),
    ('Kavitha Reddy',       16, '10th', 'Female', 45.5, 42.0, 40.0, 44.0, 44, 2, 25.0, 15.0, 6.0),
    ('Mohammed Farooq',     17, '11th', 'Male',   39.0, 36.0, 33.0, 37.0, 52, 4, 18.0, 28.0, 2.0),

    -- Medium Risk Students
    ('Deepa Krishnan',      15, '9th',  'Female', 62.0, 55.0, 60.0, 58.0, 28, 1, 48.0,  8.0, 9.0),
    ('Suresh Babu',         16, '10th', 'Male',   65.5, 58.0, 62.0, 61.0, 24, 1, 52.0, 12.0, 11.0),
    ('Ananya Pillai',       17, '11th', 'Female', 68.0, 61.0, 65.0, 63.0, 21, 0, 55.0,  6.0, 12.0),
    ('Kiran Rao',           15, '9th',  'Male',   60.0, 53.0, 58.0, 55.0, 30, 1, 42.0, 16.0, 8.5),
    ('Lakshmi Devi',        16, '10th', 'Female', 63.5, 57.0, 61.0, 59.0, 26, 1, 49.0,  9.5, 10.0),

    -- Low Risk Students
    ('Rohan Gupta',         15, '9th',  'Male',   88.0, 82.0, 90.0, 85.0,  8, 0, 75.0,  4.5, 18.0),
    ('Sneha Iyer',          16, '10th', 'Female', 92.0, 88.0, 94.0, 91.0,  5, 0, 82.0,  3.0, 22.0),
    ('Aditya Kumar',        17, '11th', 'Male',   85.5, 80.0, 87.0, 83.0, 10, 0, 71.0,  5.5, 16.5),
    ('Pooja Menon',         15, '9th',  'Female', 90.0, 85.5, 91.5, 88.0,  7, 0, 78.0,  3.5, 20.0),
    ('Vikram Singh',        17, '11th', 'Male',   87.0, 83.0, 88.5, 84.5,  9, 0, 74.0,  6.0, 17.0),
    ('Meera Nambiar',       16, '10th', 'Female', 91.0, 87.0, 93.0, 90.0,  6, 0, 80.0,  4.0, 21.0),
    ('Sanjay Patel',        15, '9th',  'Male',   86.0, 81.5, 86.5, 82.0, 11, 0, 69.0,  7.0, 15.5),
    ('Divya Nair',          17, '11th', 'Female', 89.5, 84.0, 90.5, 87.0,  8, 0, 76.0,  5.0, 19.0),
    ('Harish Verma',        16, '10th', 'Male',   83.5, 78.0, 85.0, 80.5, 12, 0, 66.0,  8.5, 14.5),
    ('Swathi Chandran',     15, '9th',  'Female', 94.0, 91.0, 96.0, 93.0,  4, 0, 88.0,  2.5, 24.0);

-- ─── Sample Predictions (linked to first 10 students) ────────────────────────────
-- These are pre-seeded for demo purposes. Real predictions are generated via API.

WITH student_ids AS (
    SELECT id, name FROM public.students ORDER BY created_at LIMIT 10
)
INSERT INTO public.predictions (student_id, risk_level, risk_badge, dropout_probability, engagement_score, model_used, interventions)
SELECT
    s.id,
    CASE
        WHEN s.name IN ('Priya Sharma','Rahul Mehta','Arjun Nair','Kavitha Reddy','Mohammed Farooq')
            THEN 'High'
        WHEN s.name IN ('Deepa Krishnan','Suresh Babu','Ananya Pillai','Kiran Rao')
            THEN 'Medium'
        ELSE 'Low'
    END,
    CASE
        WHEN s.name IN ('Priya Sharma','Rahul Mehta','Arjun Nair','Kavitha Reddy','Mohammed Farooq')
            THEN '🔴 High Risk'
        WHEN s.name IN ('Deepa Krishnan','Suresh Babu','Ananya Pillai','Kiran Rao')
            THEN '🟡 Medium Risk'
        ELSE '🟢 Low Risk'
    END,
    CASE
        WHEN s.name IN ('Priya Sharma','Rahul Mehta','Arjun Nair','Kavitha Reddy','Mohammed Farooq')
            THEN ROUND((75 + random() * 20)::numeric, 2)
        WHEN s.name IN ('Deepa Krishnan','Suresh Babu','Ananya Pillai','Kiran Rao')
            THEN ROUND((45 + random() * 20)::numeric, 2)
        ELSE ROUND((10 + random() * 25)::numeric, 2)
    END,
    ROUND((45 + random() * 40)::numeric, 2),
    'Gradient Boosting',
    '["Weekly monitoring", "Check-in with teacher"]'::jsonb
FROM student_ids s;

/*=========================
INSERT INTO public.students (
    name, age, grade, gender,
    attendance_rate, exam_score, assignment_completion, participation_score,
    num_absences, failed_subjects, socioeconomic_index, distance_from_school, study_hours_per_week
)
VALUES 
-- 🟢 STUDENT 1: The "Low Risk" Performer (High attendance, good scores, close to school)
(
    'Karan Desai', 22, 'A', 'M', 
    96.5, 89.0, 95.0, 92.0, 
    2, 0, 8.5, 3.2, 18.0
),

-- 🔴 STUDENT 2: The "High Risk" Early Warning (Low attendance, failing subjects, far from school)
(
    'Pooja Joshi', 21, 'C', 'F', 
    55.0, 42.0, 40.0, 30.0, 
    14, 2, 3.0, 15.5, 4.0
),

-- 🟡 STUDENT 3: The "Hidden Risk" Borderline Student (Average scores but dropping participation)
(
    'Rohan Naik', 23, 'B', 'M', 
    78.0, 65.0, 70.0, 50.0, 
    7, 1, 5.5, 8.0, 9.0
);*/