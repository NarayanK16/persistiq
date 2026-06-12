"""
Analytics API routes — v2.1
GET   /analytics                          — dashboard data
GET   /analytics/students                 — all students (staff only)
PATCH /analytics/students/{id}            — partial update
PUT   /analytics/students/{id}/update-and-predict — update + instant ML recalc
GET   /analytics/cohorts/live             — real Supabase cohort aggregation
"""

import random, uuid
from collections import defaultdict
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel

from schemas import (
    AnalyticsDashboard, RiskDistribution, PerformanceTrend,
    FeatureImportanceItem, PredictionResponse, StudentUpdate,
)
from utils.auth import require_approved, require_teacher_or_admin, require_student
from utils.supabase_client import get_supabase_admin, get_recent_predictions
from ml.pipeline import get_pipeline

router = APIRouter(prefix="/analytics", tags=["Analytics"])

MONTHS = ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"]

# ── helpers ────────────────────────────────────────────────────────────────────

def _generate_trend_data():
    random.seed(42)
    trends = []
    for i, month in enumerate(MONTHS):
        drift = i * 0.5
        trends.append(PerformanceTrend(
            month=month,
            avg_attendance=round(78 + drift + random.uniform(-3, 3), 1),
            avg_exam_score=round(70 + drift + random.uniform(-4, 4), 1),
            avg_engagement=round(65 + drift + random.uniform(-2, 2), 1),
            dropout_count=max(0, 12 - i + random.randint(-2, 2)),
        ))
    return trends

# ── GET /analytics ─────────────────────────────────────────────────────────────

@router.get("", response_model=AnalyticsDashboard, summary="Dashboard analytics")
async def get_analytics(current_user: dict = Depends(require_approved)):
    client = get_supabase_admin()

    preds_res = client.table("predictions").select("risk_level").execute()
    preds = preds_res.data or []
    high   = sum(1 for p in preds if p.get("risk_level") == "High")
    medium = sum(1 for p in preds if p.get("risk_level") == "Medium")
    low    = sum(1 for p in preds if p.get("risk_level") == "Low")
    total  = len(preds)
    if total == 0:
        high, medium, low, total = 24, 38, 88, 150

    students_res = client.table("students").select("id", count="exact").execute()
    total_students = students_res.count or total

    eng_res = client.table("predictions").select("engagement_score").execute()
    eng_data = eng_res.data or []
    avg_engagement = (
        round(sum(p["engagement_score"] for p in eng_data) / len(eng_data), 2)
        if eng_data else 64.5
    )

    pipeline = get_pipeline()
    importances = [
        FeatureImportanceItem(
            feature=k.replace("_", " ").title(),
            importance=round(v * 100, 2),
        )
        for k, v in sorted(pipeline.feature_importances.items(), key=lambda x: -x[1])
    ] or [
        FeatureImportanceItem(feature="Attendance Rate",       importance=28.4),
        FeatureImportanceItem(feature="Exam Score",            importance=22.1),
        FeatureImportanceItem(feature="Engagement Score",      importance=18.7),
        FeatureImportanceItem(feature="Num Absences",          importance=12.3),
        FeatureImportanceItem(feature="Assignment Completion",  importance=9.8),
        FeatureImportanceItem(feature="Socioeconomic Index",   importance=8.7),
    ]

    recent_raw = await get_recent_predictions(limit=10)
    recent = [
        PredictionResponse(
            student_id=r.get("student_id"),
            name=r.get("students", {}).get("name") if r.get("students") else None,
            risk_level=r.get("risk_level", "Low"),
            risk_badge=r.get("risk_badge", "🟢 Low Risk"),
            dropout_probability=r.get("dropout_probability", 0),
            engagement_score=r.get("engagement_score", 50),
            model_used=r.get("model_used", "Gradient Boosting"),
            confidence="Moderate",
            interventions=r.get("interventions", []),
            timestamp=r.get("created_at"),
        )
        for r in recent_raw
    ]

    return AnalyticsDashboard(
        risk_distribution=RiskDistribution(high=high, medium=medium, low=low, total=total),
        performance_trends=_generate_trend_data(),
        total_students=total_students,
        avg_engagement_score=avg_engagement,
        high_risk_percentage=round((high / total) * 100, 1) if total > 0 else 16.0,
        feature_importances=importances,
        recent_predictions=recent,
    )

# ── GET /analytics/students ────────────────────────────────────────────────────

@router.get("/students", summary="List all students (staff only)")
async def list_students(current_user: dict = Depends(require_teacher_or_admin)):
    client = get_supabase_admin()
    res = client.table("students").select("*").order("created_at", desc=True).execute()
    return {"students": res.data or [], "total": len(res.data or [])}
@router.get("/students/me", summary="Get current student's own profile")
async def get_my_student(current_user: dict = Depends(require_student)):
    client = get_supabase_admin()
    res = client.table("students").select("*").eq("user_id", current_user["user_id"]).limit(1).execute()

    if not res.data and current_user.get("email"):
        res = client.table("students").select("*").eq("email", current_user["email"]).limit(1).execute()

    if not res.data:
        raise HTTPException(status_code=404, detail="Student profile not found.")

    return {"student": res.data[0]}
# ── PATCH /analytics/students/{id} ────────────────────────────────────────────

@router.patch("/students/{student_id}", summary="Partial update (no recalc)")
async def update_student(
    student_id: str = Path(...),
    payload: StudentUpdate = ...,
    current_user: dict = Depends(require_teacher_or_admin),
):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")

    pct_fields = {
        "attendance_rate", "exam_score",
        "assignment_completion", "participation_score", "socioeconomic_index",
    }
    for field in pct_fields:
        if field in updates and not (0.0 <= updates[field] <= 100.0):
            raise HTTPException(status_code=422, detail=f"'{field}' must be 0–100.")

    client = get_supabase_admin()
    res = client.table("students").update(updates).eq("id", student_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Student not found.")
    
    student_row = res.data[0]
    
    # If the student is being verified, generate a prediction for them so the dashboard populates
    if updates.get("is_verified") is True:
        import uuid
        from ml.pipeline import get_pipeline
        
        feature_keys = [
            "age", "attendance_rate", "exam_score", "assignment_completion",
            "participation_score", "num_absences", "failed_subjects",
            "socioeconomic_index", "distance_from_school", "study_hours_per_week",
        ]
        # Use sensible defaults for any fields that are None/missing (common for pasted students)
        field_defaults = {
            "age": 16,
            "attendance_rate": 75.0,
            "exam_score": 60.0,
            "assignment_completion": 70.0,
            "participation_score": 60.0,
            "num_absences": 10,
            "failed_subjects": 0,
            "socioeconomic_index": 50.0,
            "distance_from_school": 5.0,
            "study_hours_per_week": 10.0,
        }
        feature_data = {
            k: float(student_row.get(k) if student_row.get(k) is not None else field_defaults[k])
            for k in feature_keys
        }
        
        pipeline = get_pipeline()
        result = pipeline.predict(feature_data)
        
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
        
        # Log verification to audit table
        audit_data = {
            "action": "student_verify",
            "actor_id": current_user.get("user_id"),
            "actor_email": current_user.get("email"),
            "actor_role": current_user.get("role"),
            "target_id": student_id,
            "target_type": "student",
            "details": {"fields_updated": list(updates.keys()), "old_values": {}, "new_values": updates},
        }
        client.table("audit_logs").insert(audit_data).execute()

        return {"success": True, "updated_fields": list(updates.keys()), "student": student_row, "prediction": pred_payload}

    audit_data = {
        "action": "student_update",
        "actor_id": current_user.get("user_id"),
        "actor_email": current_user.get("email"),
        "actor_role": current_user.get("role"),
        "target_id": student_id,
        "target_type": "student",
        "details": {"fields_updated": list(updates.keys()), "old_values": {}, "new_values": updates},
    }
    client.table("audit_logs").insert(audit_data).execute()
    
    return {"success": True, "updated_fields": list(updates.keys()), "student": student_row}

# ── DELETE /analytics/students/{id} ──────────────────────────────────────────

@router.delete("/students/{student_id}", summary="Delete a student and their predictions")
async def delete_student(
    student_id: str = Path(...),
    current_user: dict = Depends(require_teacher_or_admin),
):
    """
    Permanently deletes a student row and their associated prediction row from Supabase.
    Only teachers and admins can perform this action.
    """
    client = get_supabase_admin()

    # Verify student exists first
    check = client.table("students").select("id, name").eq("id", student_id).execute()
    if not check.data:
        raise HTTPException(status_code=404, detail="Student not found.")

    student_name = check.data[0].get("name", "Unknown")

    # Delete prediction rows first (foreign key safety)
    client.table("predictions").delete().eq("student_id", student_id).execute()

    # Delete the student row
    client.table("students").delete().eq("id", student_id).execute()

    # Log to audit table
    audit_data = {
        "action": "student_delete",
        "actor_id": current_user.get("user_id"),
        "actor_email": current_user.get("email"),
        "actor_role": current_user.get("role"),
        "target_id": student_id,
        "target_type": "student",
        "details": {"deleted_student": student_name},
    }
    client.table("audit_logs").insert(audit_data).execute()

    return {"success": True, "deleted_student_id": student_id, "message": f"{student_name} deleted successfully."}


# ── PUT /analytics/students/{id}/update-and-predict ───────────────────────────

@router.put(
    "/students/{student_id}/update-and-predict",
    summary="Update student metrics and immediately recalculate dropout risk",
)
async def update_and_predict(
    student_id: str = Path(...),
    payload: StudentUpdate = ...,
    current_user: dict = Depends(require_teacher_or_admin),
):
    """
    1. Writes changed fields to Supabase students table.
    2. Fetches the full updated row.
    3. Runs ML pipeline on the new values.
    4. Replaces the student's prediction row with fresh results.
    Returns student + prediction together.
    """
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")

    # Validate percentage fields (0–100)
    pct_fields = {
        "attendance_rate", "exam_score",
        "assignment_completion", "participation_score", "socioeconomic_index",
    }
    for field in pct_fields:
        if field in updates and not (0.0 <= float(updates[field]) <= 100.0):
            raise HTTPException(status_code=422, detail=f"'{field}' must be 0–100.")

    client = get_supabase_admin()

    # 1 — persist the edit
    update_res = client.table("students").update(updates).eq("id", student_id).execute()
    if not update_res.data:
        raise HTTPException(status_code=404, detail="Student not found.")
    student_row = update_res.data[0]

    # 2 — build ML feature dict from full DB row
    feature_keys = [
        "age", "attendance_rate", "exam_score", "assignment_completion",
        "participation_score", "num_absences", "failed_subjects",
        "socioeconomic_index", "distance_from_school", "study_hours_per_week",
    ]
    feature_data = {k: float(student_row.get(k, 0) or 0) for k in feature_keys}

    # 3 — run ML prediction
    pipeline = get_pipeline()
    result   = pipeline.predict(feature_data)

    # 4 — replace prediction row (delete old, insert fresh)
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
        "message":    f"Updated and recalculated: {result.risk_badge} ({result.probability:.1f}%)",
    }

# ── POST /analytics/students ──────────────────────────────────────────────────

@router.post("/students", summary="Create new student (students only)")
async def create_student(
    payload: StudentUpdate = ...,
    current_user: dict = Depends(require_student),
):
    """
    Students create their own profile during onboarding.
    Requires student role and sets is_verified=True.
    """
    client = get_supabase_admin()

    # Add user_id, email, and is_verified
    student_data = payload.model_dump()
    student_data["user_id"] = current_user["user_id"]
    student_data["email"] = current_user.get("email")
    student_data["is_verified"] = True

    # Validate required fields
    required = ["name", "age", "attendance_rate", "exam_score", "assignment_completion", "participation_score"]
    for field in required:
        if field not in student_data or student_data[field] is None:
            raise HTTPException(status_code=422, detail=f"'{field}' is required.")

    # Insert student
    res = client.table("students").insert(student_data).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to create student profile.")

    student_row = res.data[0]

    # Log the creation to audit table
    audit_data = {
        "action": "student_create",
        "actor_id": current_user.get("user_id"),
        "actor_email": current_user.get("email"),
        "actor_role": current_user.get("role"),
        "target_id": student_row["id"],
        "target_type": "student",
        "details": {"created_fields": list(student_data.keys()), "values": student_data},
    }
    client.table("audit_logs").insert(audit_data).execute()

    # Generate initial prediction
    feature_keys = [
        "age", "attendance_rate", "exam_score", "assignment_completion",
        "participation_score", "num_absences", "failed_subjects",
        "socioeconomic_index", "distance_from_school", "study_hours_per_week",
    ]
    feature_data = {k: float(student_row.get(k, 0) or 0) for k in feature_keys}

    pipeline = get_pipeline()
    result = pipeline.predict(feature_data)

    pred_payload = {
        "id":                  str(uuid.uuid4()),
        "student_id":          student_row["id"],
        "risk_level":          result.risk_level,
        "risk_badge":          result.risk_badge,
        "dropout_probability": result.probability,
        "engagement_score":    result.engagement_score,
        "model_used":          result.model_used,
        "interventions":       result.interventions,
    }
    client.table("predictions").insert(pred_payload).execute()

    return {
        "success": True,
        "student": student_row,
        "prediction": pred_payload,
        "message": "Profile created successfully!",
    }

# ── GET /analytics/cohorts/live ───────────────────────────────────────────────

@router.get("/cohorts/live", summary="Real Supabase cohort aggregation")
async def live_cohorts(current_user: dict = Depends(require_teacher_or_admin)):
    """
    Pulls every student + their latest prediction from Supabase,
    groups by grade, and returns cohort-level stats.
    Students without a prediction row get risk estimated from their raw metrics.
    No mock data — 100% live from DB.
    """
    client = get_supabase_admin()

    students_res = client.table("students").select(
        "id, name, grade, attendance_rate, exam_score, participation_score, "
        "assignment_completion, num_absences, study_hours_per_week"
    ).execute()
    students = students_res.data or []

    preds_res = client.table("predictions").select(
        "student_id, risk_level, dropout_probability, engagement_score"
    ).execute()
    pred_map = {p["student_id"]: p for p in (preds_res.data or [])}

    def estimate_risk(s: dict):
        """Estimate dropout probability from raw student fields when no prediction exists."""
        att  = float(s.get("attendance_rate", 75) or 75)
        exam = float(s.get("exam_score", 60) or 60)
        asgn = float(s.get("assignment_completion", 70) or 70)
        abs_ = int(s.get("num_absences", 10) or 10)
        hrs  = float(s.get("study_hours_per_week", 10) or 10)
        part = float(s.get("participation_score", 60) or 60)

        score = 0
        if att  < 50:  score += 40
        elif att  < 65: score += 25
        elif att  < 75: score += 10

        if exam < 40:  score += 30
        elif exam < 55: score += 18
        elif exam < 65: score += 8

        if abs_ > 30:  score += 20
        elif abs_ > 20: score += 10
        elif abs_ > 12: score += 4

        if asgn < 40:  score += 10
        elif asgn < 60: score += 5

        if hrs  < 5:   score += 8
        elif hrs  < 8:  score += 3

        prob = min(float(score), 95.0)
        risk = "High" if prob >= 70 else "Medium" if prob >= 40 else "Low"
        engagement = round(att * 0.35 + part * 0.25 + asgn * 0.20 + exam * 0.20, 1)
        return risk, prob, engagement

    grade_buckets = defaultdict(list)
    for s in students:
        grade = (s.get("grade") or "Unknown").strip()
        pred  = pred_map.get(s["id"])

        if pred:
            risk_level   = pred.get("risk_level", "Low")
            dropout_prob = float(pred.get("dropout_probability", 0) or 0)
            engagement   = float(pred.get("engagement_score", 50) or 50)
        else:
            risk_level, dropout_prob, engagement = estimate_risk(s)

        grade_buckets[grade].append({
            **s,
            "risk_level":          risk_level,
            "dropout_probability": dropout_prob,
            "engagement_score":    engagement,
        })

    # Sort grades naturally: 9th, 10th, 11th, 12th, then anything else
    def grade_sort_key(g):
        order = {"9th": 1, "10th": 2, "11th": 3, "12th": 4}
        return order.get(g, 99)

    cohorts = []
    for grade, members in sorted(grade_buckets.items(), key=lambda x: grade_sort_key(x[0])):
        n    = len(members)
        high = sum(1 for m in members if m["risk_level"] == "High")
        med  = sum(1 for m in members if m["risk_level"] == "Medium")
        low  = sum(1 for m in members if m["risk_level"] == "Low")

        # Include individual student list for deep-dive table
        student_list = sorted(
            [
                {
                    "id":                   m["id"],
                    "name":                 m.get("name", ""),
                    "risk_level":           m["risk_level"],
                    "dropout_probability":  round(m["dropout_probability"], 1),
                    "engagement_score":     round(m["engagement_score"], 1),
                    "attendance_rate":      m.get("attendance_rate"),
                    "exam_score":           m.get("exam_score"),
                }
                for m in members
            ],
            key=lambda x: -x["dropout_probability"]
        )

        cohorts.append({
            "cohort_name":      grade,
            "total_students":   n,
            "high_risk":        high,
            "medium_risk":      med,
            "low_risk":         low,
            "avg_attendance":   round(sum(m.get("attendance_rate") or 0 for m in members) / n, 1),
            "avg_exam_score":   round(sum(m.get("exam_score") or 0 for m in members) / n, 1),
            "avg_engagement":   round(sum(m["engagement_score"] for m in members) / n, 1),
            "avg_dropout_prob": round(sum(m["dropout_probability"] for m in members) / n, 1),
            "dropout_risk_pct": round(high / n * 100, 1),
            "students":         student_list,
        })

    total      = sum(c["total_students"] for c in cohorts)
    total_high = sum(c["high_risk"] for c in cohorts)
    return {
        "cohorts":          cohorts,
        "total_students":   total,
        "overall_risk_pct": round(total_high / total * 100, 1) if total else 0,
        "source":           "live_supabase",
    }
