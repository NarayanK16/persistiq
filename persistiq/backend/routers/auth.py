"""
backend/routers/auth.py

POST /auth/register          - create user + profile row
POST /auth/login             - sign in and return session
POST /auth/forgot-password   - send password-reset email via Supabase
POST /auth/reset-password    - update password using recovery token from email link
GET  /auth/pending-students  - approved students without a student record yet
POST /auth/enroll-student    - admin submits student data, creates students row
"""

import os
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv
from utils.supabase_client import get_supabase_admin, get_supabase_anon

load_dotenv()

router = APIRouter(prefix="/auth", tags=["Auth"])


class RegisterRequest(BaseModel):
    email:     str
    password:  str
    full_name: str
    role:      str = "student"


class LoginRequest(BaseModel):
    email:    str
    password: str


# ---------------------------------------------------------------------------
# POST /auth/register
# ---------------------------------------------------------------------------

@router.post("/register", summary="Register a new user account")
async def register(payload: RegisterRequest):
    """
    Creates a Supabase auth user via the admin client, then upserts a profiles row.
    Returns 200 on success, 409 if email already taken.
    """
    if payload.role not in ("student", "teacher"):
        raise HTTPException(status_code=400, detail="Role must be 'student' or 'teacher'.")

    admin = get_supabase_admin()

    # 1. Check if profile already exists
    existing_res = admin.table("profiles").select("id").eq("email", payload.email).limit(1).execute()
    if existing_res and existing_res.data and len(existing_res.data) > 0:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    # 2. Create auth user via admin SDK
    try:
        auth_res = admin.auth.admin.create_user({
            "email":         payload.email,
            "password":      payload.password,
            "email_confirm": True,
            "user_metadata": {
                "full_name": payload.full_name,
                "role":      payload.role,
            },
        })
        user = auth_res.user
    except Exception as e:
        msg = str(e).lower()
        if "already" in msg or "duplicate" in msg or "exists" in msg:
            raise HTTPException(status_code=409, detail="An account with this email already exists.")
        raise HTTPException(
            status_code=503,
            detail=f"Auth service temporarily unreachable: {str(e)[:200]}. Please try again."
        )

    if not user or not user.id:
        raise HTTPException(status_code=500, detail="User creation returned no ID.")

    # 3. Upsert profile row
    try:
        admin.table("profiles").upsert({
            "id":          user.id,
            "email":       payload.email,
            "full_name":   payload.full_name,
            "role":        payload.role,
            "is_approved": False,
        }, on_conflict="id").execute()
    except Exception as e:
        print(f"Profile upsert warning for {user.id}: {e}")

    return {
        "success": True,
        "user_id": user.id,
        "email":   payload.email,
        "role":    payload.role,
        "message": "Account created! Awaiting admin approval before you can sign in.",
    }


# ---------------------------------------------------------------------------
# POST /auth/login
# ---------------------------------------------------------------------------

@router.post("/login", summary="Sign in and get session token")
async def login(payload: LoginRequest):
    """
    Signs in via Supabase anon client, returns access_token + profile.
    """
    anon = get_supabase_anon()

    try:
        auth_res = anon.auth.sign_in_with_password({
            "email":    payload.email,
            "password": payload.password,
        })
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    if not auth_res.session or not auth_res.user:
        raise HTTPException(status_code=401, detail="Login failed - please check your credentials.")

    user_id = auth_res.user.id
    admin   = get_supabase_admin()

    # Fetch profile
    profile_res = admin.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    profile     = profile_res.data[0] if profile_res and profile_res.data else None

    if not profile:
        try:
            meta = auth_res.user.user_metadata or {}
            admin.table("profiles").upsert({
                "id":          user_id,
                "email":       payload.email,
                "full_name":   meta.get("full_name", ""),
                "role":        meta.get("role", "student"),
                "is_approved": False,
            }, on_conflict="id").execute()
        except Exception:
            pass
        raise HTTPException(
            status_code=403,
            detail="Your account profile is being set up. Please try signing in again in a moment."
        )

    if not profile.get("is_approved"):
        raise HTTPException(
            status_code=403,
            detail="Your account is pending admin approval. Contact Narayan."
        )

    return {
        "success":      True,
        "access_token": auth_res.session.access_token,
        "token_type":   "bearer",
        "user_id":      user_id,
        "email":        payload.email,
        "full_name":    profile.get("full_name", ""),
        "role":         profile.get("role", "student"),
        "is_approved":  profile.get("is_approved", False),
    }


# ---------------------------------------------------------------------------
# POST /auth/forgot-password
# ---------------------------------------------------------------------------

class ForgotPasswordRequest(BaseModel):
    email: str


@router.post("/forgot-password", summary="Send password reset email")
async def forgot_password(payload: ForgotPasswordRequest):
    """
    Triggers a Supabase password-reset email for the given address.
    Always returns 200 — never reveals whether the email is registered.
    """
    try:
        anon = get_supabase_anon()
        anon.auth.reset_password_email(
            payload.email,
            options={"redirect_to": os.getenv("PASSWORD_RESET_REDIRECT_URL", "http://localhost:5173/reset-password")},
        )
    except Exception as e:
        # Log internally but don't expose to client
        print(f"[forgot-password] Supabase error (suppressed): {e}")

    return {
        "success": True,
        "message": "If that email is registered you will receive a reset link shortly.",
    }


# ---------------------------------------------------------------------------
# POST /auth/reset-password
# ---------------------------------------------------------------------------

class ResetPasswordRequest(BaseModel):
    access_token: str
    refresh_token: str
    new_password: str


@router.post("/reset-password", summary="Update password using recovery token")
async def reset_password(payload: ResetPasswordRequest):
    """
    Accepts the recovery access_token from the Supabase reset-email link
    and updates the user's password.
    """
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    try:
        anon = get_supabase_anon()
        # Establish a session from the recovery token so we can call updateUser
        session_res = anon.auth.set_session(payload.access_token, payload.refresh_token)
        if not session_res or not session_res.session:
            raise HTTPException(status_code=401, detail="Invalid or expired reset token.")

        # Update the password
        anon.auth.update_user({"password": payload.new_password})
    except HTTPException:
        raise
    except Exception as e:
        msg = str(e).lower()
        if "expired" in msg or "invalid" in msg or "jwt" in msg:
            raise HTTPException(status_code=401, detail="Reset link has expired or is invalid. Please request a new one.")
        raise HTTPException(status_code=500, detail=f"Failed to reset password: {str(e)[:200]}")

    return {
        "success": True,
        "message": "Password updated successfully. You can now sign in with your new password.",
    }


# ---------------------------------------------------------------------------
# In-memory set: profile IDs enrolled this server session
# ---------------------------------------------------------------------------
_enrolled_profiles: set = set()


# ---------------------------------------------------------------------------
# GET /auth/pending-students
# ---------------------------------------------------------------------------

@router.get("/pending-students", summary="All users (students + teachers) waiting for validation")
async def pending_students():
    """
    Returns profiles where:
      - role = 'student' OR 'teacher'
      - Students: no linked student row yet (user_id not present in students table)
      - Teachers: not yet approved (is_approved = False)
    Shows ALL signups so admin can validate them in Data Validator.
    """
    admin = get_supabase_admin()

    # Fetch ALL student and teacher profiles
    profiles_res = admin.table("profiles") \
        .select("id, email, full_name, role, is_approved") \
        .in_("role", ["student", "teacher"]) \
        .order("created_at", desc=True) \
        .execute()

    all_profiles = profiles_res.data if profiles_res and profiles_res.data else []

    # Find profile IDs that already have a student row (linked via user_id)
    try:
        students_res = admin.table("students").select("user_id").not_.is_("user_id", "null").execute()
        enrolled_ids = {s["user_id"] for s in (students_res.data or []) if s.get("user_id")}
    except Exception:
        enrolled_ids = set()

    # Filter pending users:
    # - Students: not yet enrolled (no student record)
    # - Teachers: not yet approved
    pending = []
    for p in all_profiles:
        if p["id"] in _enrolled_profiles:
            continue
        
        if p["role"] == "student":
            # Student needs enrollment (no student record yet)
            if p["id"] not in enrolled_ids:
                pending.append(p)
        elif p["role"] == "teacher":
            # Teacher just needs approval
            if not p.get("is_approved"):
                pending.append(p)

    return {"pending": pending, "total": len(pending)}


# ---------------------------------------------------------------------------
# POST /auth/enroll-student
# ---------------------------------------------------------------------------

class EnrollStudentRequest(BaseModel):
    profile_id:            str
    name:                  str
    age:                   int
    gender:                str
    grade:                 str
    attendance_rate:       float
    exam_score:            float
    assignment_completion: float
    participation_score:   float
    num_absences:          int
    study_hours_per_week:  float
    failed_subjects:       int
    socioeconomic_index:   float = 50.0
    distance_from_school:  float = 5.0


@router.post("/enroll-student", summary="Submit student academic data - moves to students table")
async def enroll_student(payload: EnrollStudentRequest):
    """
    1. Sets is_approved = True on the profile (grants login access).
    2. Creates a row in the students table with all academic data.
    3. Saves user_id + email so /students/me can find this record.
    Student disappears from Data Validator and appears in Student Registry.
    """
    admin = get_supabase_admin()

    # Fetch the student's email and role from their profile row
    profile_res = admin.table("profiles").select("email, role").eq("id", payload.profile_id).limit(1).execute()
    if not profile_res or not profile_res.data:
        raise HTTPException(status_code=404, detail="Profile not found.")
    
    profile = profile_res.data[0]
    student_email = profile.get("email")
    user_role = profile.get("role")

    # Ensure this is a student profile
    if user_role != "student":
        raise HTTPException(status_code=400, detail="This endpoint is only for student enrollment.")

    # ── Step 1: Approve the profile so the student can log in ─────────────────
    admin.table("profiles").update({"is_approved": True}).eq("id", payload.profile_id).execute()

    # ── Step 2: Create the student row ─────────────────────────────────────────
    student_row = {
        "name":                  str(payload.name).strip(),
        "age":                   int(payload.age),
        "gender":                payload.gender,
        "grade":                 str(payload.grade).strip(),
        "attendance_rate":       round(float(payload.attendance_rate), 2),
        "exam_score":            round(float(payload.exam_score), 2),
        "assignment_completion": round(float(payload.assignment_completion), 2),
        "participation_score":   round(float(payload.participation_score), 2),
        "num_absences":          int(payload.num_absences),
        "study_hours_per_week":  round(float(payload.study_hours_per_week), 2),
        "failed_subjects":       int(payload.failed_subjects),
        "socioeconomic_index":   round(float(payload.socioeconomic_index), 2),
        "distance_from_school":  round(float(payload.distance_from_school), 2),
        "user_id":               payload.profile_id,
        "email":                 student_email,
        "is_verified":           True,
    }

    try:
        result = admin.table("students").insert(student_row).execute()
        if not result or not result.data:
            raise HTTPException(status_code=500, detail="Failed to create student record.")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)[:300]}")

    # Clean up any old unlinked record for this student name
    try:
        old = admin.table("students").select("id") \
            .eq("name", str(payload.name).strip()).is_("user_id", "null").limit(5).execute()
        for row in (old.data or []):
            admin.table("students").delete().eq("id", row["id"]).execute()
    except Exception:
        pass

    # ── Step 3: Run ML pipeline and insert prediction row ─────────────────────
    try:
        import uuid as _uuid
        from ml.pipeline import get_pipeline

        feature_keys = [
            "age", "attendance_rate", "exam_score", "assignment_completion",
            "participation_score", "num_absences", "failed_subjects",
            "socioeconomic_index", "distance_from_school", "study_hours_per_week",
        ]
        field_defaults = {
            "age": 16, "attendance_rate": 75.0, "exam_score": 60.0,
            "assignment_completion": 70.0, "participation_score": 60.0,
            "num_absences": 10, "failed_subjects": 0,
            "socioeconomic_index": 50.0, "distance_from_school": 5.0,
            "study_hours_per_week": 10.0,
        }
        student_db_row = result.data[0]
        feature_data = {
            k: float(student_db_row.get(k) if student_db_row.get(k) is not None else field_defaults[k])
            for k in feature_keys
        }

        pipeline = get_pipeline()
        ml_result = pipeline.predict(feature_data)

        admin.table("predictions").insert({
            "id":                  str(_uuid.uuid4()),
            "student_id":          student_db_row["id"],
            "risk_level":          ml_result.risk_level,
            "risk_badge":          ml_result.risk_badge,
            "dropout_probability": ml_result.probability,
            "engagement_score":    ml_result.engagement_score,
            "model_used":          ml_result.model_used,
            "interventions":       ml_result.interventions,
        }).execute()
    except Exception as e:
        # Non-fatal — student is enrolled, prediction can be generated later
        import logging
        logging.getLogger(__name__).warning(f"Prediction generation failed for enrolled student: {e}")

    _enrolled_profiles.add(payload.profile_id)

    return {
        "success":    True,
        "student_id": result.data[0].get("id"),
        "message":    f"Student '{payload.name}' enrolled and approved successfully.",
    }


# ---------------------------------------------------------------------------
# POST /auth/approve-teacher
# ---------------------------------------------------------------------------

class ApproveTeacherRequest(BaseModel):
    profile_id: str


@router.post("/approve-teacher", summary="Approve teacher - grants login access")
async def approve_teacher(payload: ApproveTeacherRequest):
    """
    Approves a teacher profile so they can log in.
    Teachers don't need academic data, just simple approval.
    """
    admin = get_supabase_admin()

    # Verify it's a teacher profile
    profile_res = admin.table("profiles").select("email, full_name, role").eq("id", payload.profile_id).limit(1).execute()
    if not profile_res or not profile_res.data:
        raise HTTPException(status_code=404, detail="Profile not found.")
    
    profile = profile_res.data[0]
    if profile.get("role") != "teacher":
        raise HTTPException(status_code=400, detail="This endpoint is only for teacher approval.")

    # Approve the teacher
    admin.table("profiles").update({"is_approved": True}).eq("id", payload.profile_id).execute()
    
    _enrolled_profiles.add(payload.profile_id)

    return {
        "success": True,
        "message": f"Teacher '{profile.get('full_name')}' approved successfully.",
    }
