"""
backend/routers/students.py  — NEW FILE

Student self-service endpoints:
  POST /students/onboard          — student submits their profile for the first time
  GET  /students/me               — student fetches their own record
  GET  /students/pending          — teacher/admin sees all unverified students
  PUT  /students/{id}/verify      — teacher/admin toggles is_verified
  PUT  /students/{id}/update-full — teacher/admin edits any field + saves to DB
"""

import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel, Field
from typing import Optional

from utils.auth import require_approved, require_teacher_or_admin
from utils.supabase_client import get_supabase_admin
from ml.pipeline import get_pipeline

router = APIRouter(prefix="/students", tags=["Students"])


# ── Pydantic models ────────────────────────────────────────────────────────────

class OnboardingPayload(BaseModel):
    """Fields the student fills in on their first login."""
    name:                   str   = Field(..., min_length=2, max_length=100)
    age:                    int   = Field(..., ge=5, le=25)
    grade:                  Optional[str]   = None
    gender:                 Optional[str]   = None   # Male | Female | Non-binary | Prefer not to say
    attendance_rate:        float = Field(75.0, ge=0, le=100)
    exam_score:             float = Field(60.0, ge=0, le=100)
    assignment_completion:  float = Field(70.0, ge=0, le=100)
    participation_score:    float = Field(60.0, ge=0, le=100)
    num_absences:           int   = Field(0,    ge=0)
    failed_subjects:        int   = Field(0,    ge=0, le=20)
    study_hours_per_week:   float = Field(10.0, ge=0, le=168)
    socioeconomic_index:    float = Field(50.0, ge=0, le=100)
    distance_from_school:   float = Field(5.0,  ge=0)


class StudentFullUpdate(BaseModel):
    """Any field, all optional — teacher/admin edits."""
    name:                   Optional[str]   = None
    age:                    Optional[int]   = None
    grade:                  Optional[str]   = None
    gender:                 Optional[str]   = None
    attendance_rate:        Optional[float] = None
    exam_score:             Optional[float] = None
    assignment_completion:  Optional[float] = None
    participation_score:    Optional[float] = None
    num_absences:           Optional[int]   = None
    failed_subjects:        Optional[int]   = None
    study_hours_per_week:   Optional[float] = None
    socioeconomic_index:    Optional[float] = None
    distance_from_school:   Optional[float] = None


class VerifyPayload(BaseModel):
    is_verified: bool


# ── POST /students/onboard ─────────────────────────────────────────────────────

@router.post("/onboard", summary="Student submits their profile for the first time")
async def onboard_student(
    payload: OnboardingPayload,
    current_user: dict = Depends(require_approved),
):
    """
    Called once when a student first logs in and fills the onboarding form.
    Creates a row in public.students linked to their auth user_id.
    is_verified = false until a teacher/admin reviews and approves.
    """
    if current_user["role"] != "student":
        raise HTTPException(
            status_code=403,
            detail="Only students can submit their own onboarding profile."
        )

    client      = get_supabase_admin()
    user_id     = current_user["user_id"]

    # Check if row already exists for this user
    existing = client.table("students").select("id, is_verified") \
        .eq("user_id", user_id).execute()

    if existing.data:
        row = existing.data[0]
        if row.get("is_verified"):
            raise HTTPException(
                status_code=409,
                detail="Your profile is already verified. Contact your teacher to update any details."
            )
        # Allow re-submission before verification
        upd = client.table("students") \
            .update({**payload.model_dump(), "updated_at": datetime.now(timezone.utc).isoformat()}) \
            .eq("user_id", user_id).execute()
        return {
            "success":    True,
            "action":     "updated",
            "student":    upd.data[0] if upd.data else {},
            "message":    "Profile updated. Awaiting teacher/admin verification.",
        }

    # Create new student row
    new_row = {
        "id":          str(uuid.uuid4()),
        "user_id":     user_id,
        "is_verified": False,
        **payload.model_dump(),
    }
    res = client.table("students").insert(new_row).execute()

    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create student profile.")

    return {
        "success":  True,
        "action":   "created",
        "student":  res.data[0],
        "message":  "Profile submitted. A teacher or admin will review and verify it shortly.",
    }


# ── GET /students/me ───────────────────────────────────────────────────────────

@router.get("/me", summary="Student fetches their own profile")
async def get_my_profile(current_user: dict = Depends(require_approved)):
    """
    Returns the logged-in student's row from public.students.
    Also returns their latest prediction if one exists.
    """
    client  = get_supabase_admin()
    user_id = current_user["user_id"]

    res = client.table("students").select("*").eq("user_id", user_id).execute()

    if not res.data:
        return {
            "has_profile": False,
            "student":     None,
            "prediction":  None,
            "message":     "No profile found. Please complete the onboarding form.",
        }

    student = res.data[0]
    student_id = student["id"]

    # Fetch latest prediction
    pred_res = client.table("predictions") \
        .select("*") \
        .eq("student_id", student_id) \
        .order("created_at", desc=True) \
        .limit(1) \
        .execute()
    prediction = pred_res.data[0] if pred_res.data else None

    return {
        "has_profile": True,
        "student":     student,
        "prediction":  prediction,
        "is_verified": student.get("is_verified", False),
    }


# ── GET /students/pending ──────────────────────────────────────────────────────

@router.get("/pending", summary="Teacher/Admin: list all unverified student profiles")
async def get_pending_students(
    current_user: dict = Depends(require_teacher_or_admin),
):
    """
    Returns all students with is_verified = false.
    Teachers and admins use this to review and edit onboarding submissions.
    """
    client = get_supabase_admin()

    res = client.table("students") \
        .select("*, profiles!students_user_id_fkey(email, full_name, role)") \
        .eq("is_verified", False) \
        .order("created_at", desc=True) \
        .execute()

    students = res.data or []
    return {
        "total":    len(students),
        "students": students,
    }


# ── PUT /students/{id}/verify ──────────────────────────────────────────────────

@router.put(
    "/{student_id}/verify",
    summary="Teacher/Admin: verify or unverify a student profile"
)
async def verify_student(
    student_id: str = Path(...),
    payload:    VerifyPayload = ...,
    current_user: dict = Depends(require_teacher_or_admin),
):
    """
    Toggles is_verified for a student row.
    Once verified, the student can see their full dashboard.
    If verified, a prediction is generated to ensure the dashboard populates.
    """
    client = get_supabase_admin()

    res = client.table("students") \
        .update({"is_verified": payload.is_verified,
                 "updated_at": datetime.now(timezone.utc).isoformat()}) \
        .eq("id", student_id) \
        .execute()

    if not res.data:
        raise HTTPException(status_code=404, detail="Student not found.")

    student_row = res.data[0]
    
    # Generate prediction if verifying
    prediction_data = None
    if payload.is_verified:
        feature_keys = [
            "age", "attendance_rate", "exam_score", "assignment_completion",
            "participation_score", "num_absences", "failed_subjects",
            "socioeconomic_index", "distance_from_school", "study_hours_per_week",
        ]
        feature_data = {k: float(student_row.get(k) or 0) for k in feature_keys}
        
        pipeline = get_pipeline()
        result = pipeline.predict(feature_data)
        
        # Replace any existing prediction row
        client.table("predictions").delete().eq("student_id", student_id).execute()
        
        prediction_data = {
            "id":                  str(uuid.uuid4()),
            "student_id":          student_id,
            "risk_level":          result.risk_level,
            "risk_badge":          result.risk_badge,
            "dropout_probability": result.probability,
            "engagement_score":    result.engagement_score,
            "model_used":          result.model_used,
            "interventions":       result.interventions,
        }
        client.table("predictions").insert(prediction_data).execute()

    action = "verified" if payload.is_verified else "unverified"
    return {
        "success": True,
        "action":  action,
        "student": student_row,
        "prediction": prediction_data,
        "message": f"Student profile {action} successfully.",
    }


# ── PUT /students/{id}/update-full ────────────────────────────────────────────

@router.put(
    "/{student_id}/update-full",
    summary="Teacher/Admin: edit any student field and recalculate dropout risk"
)
async def update_student_full(
    student_id:  str = Path(...),
    payload:     StudentFullUpdate = ...,
    current_user: dict = Depends(require_teacher_or_admin),
):
    """
    1. Validates that only non-None fields are written.
    2. Persists changes to public.students in Supabase.
    3. Fetches the full updated row.
    4. Runs the ML pipeline on the new values.
    5. Replaces the prediction row with fresh results.
    Returns: updated student + fresh prediction.
    """
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    # Range validation for percentage fields
    pct_fields = {
        "attendance_rate", "exam_score",
        "assignment_completion", "participation_score",
        "socioeconomic_index",
    }
    for field in pct_fields:
        if field in updates:
            val = float(updates[field])
            if not (0.0 <= val <= 100.0):
                raise HTTPException(
                    status_code=422,
                    detail=f"'{field}' must be between 0 and 100. Got: {val}"
                )

    client = get_supabase_admin()
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()

    # 1 — write to Supabase
    upd_res = client.table("students") \
        .update(updates) \
        .eq("id", student_id) \
        .execute()

    if not upd_res.data:
        raise HTTPException(status_code=404, detail="Student not found.")

    student_row = upd_res.data[0]

    # 2 — build ML feature dict
    feature_keys = [
        "age", "attendance_rate", "exam_score", "assignment_completion",
        "participation_score", "num_absences", "failed_subjects",
        "socioeconomic_index", "distance_from_school", "study_hours_per_week",
    ]
    feature_data = {k: float(student_row.get(k) or 0) for k in feature_keys}

    # 3 — run ML prediction
    pipeline = get_pipeline()
    result   = pipeline.predict(feature_data)

    # 4 — replace prediction row
    client.table("predictions").delete().eq("student_id", student_id).execute()
    pred_payload = {
        "id":                  str(uuid.uuid4()),
        "student_id":          student_id,
        "risk_level":          result.risk_level,
        "risk_badge":          result.risk_badge,
        "dropout_probability": result.probability,
        "engagement_score":    result.engagement_score,
        "model_used":          result.model_used,
        "interventions":       result.interventions,
    }
    client.table("predictions").insert(pred_payload).execute()

    return {
        "success":    True,
        "student":    student_row,
        "prediction": pred_payload,
        "message":    f"Saved to DB. New risk: {result.risk_badge} ({result.probability:.1f}%)",
    }
