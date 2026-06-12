"""
Feature 1 + 19: Real-Time Alert System & Risk Escalation Engine
GET  /alerts                   — fetch all current alerts
POST /alerts/scan              — scan all students and generate alerts
PATCH /alerts/{id}/read        — mark alert as read
POST /alerts/mark-all-read     — mark all as read
POST /alerts/thresholds        — update alert thresholds
GET  /alerts/thresholds        — get current thresholds
"""

import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from schemas import AlertsResponse, Alert, AlertThresholds
from utils.auth import require_approved, require_teacher_or_admin
from utils.supabase_client import get_supabase_admin

router = APIRouter(prefix="/alerts", tags=["Alerts"])

# In-memory store — keyed by (student_id, alert_type) for deduplication
_alerts: list[Alert] = []
_thresholds = AlertThresholds()


# ── GET /alerts ────────────────────────────────────────────────────────────────

@router.get("", response_model=AlertsResponse, summary="Get all alerts")
async def get_alerts(current_user: dict = Depends(require_approved)):
    unread   = sum(1 for a in _alerts if not a.is_read)
    critical = sum(1 for a in _alerts if a.severity in ("critical", "high"))
    return AlertsResponse(
        total=len(_alerts),
        unread=unread,
        critical_count=critical,
        alerts=sorted(_alerts, key=lambda a: a.created_at, reverse=True),
    )


# ── POST /alerts/scan ─────────────────────────────────────────────────────────

@router.post("/scan", summary="Scan all students and regenerate alerts")
async def scan_and_generate(current_user: dict = Depends(require_teacher_or_admin)):
    """
    Clears all existing alerts and does a fresh scan of every student.
    One alert per (student, alert_type) — no duplicates.
    Alert count reflects issues found, NOT number of students.
    """
    global _alerts
    now    = datetime.now(timezone.utc).isoformat()
    client = get_supabase_admin()

    # Fetch students
    students_res = client.table("students").select(
        "id, name, attendance_rate, exam_score, num_absences"
    ).execute()
    students = students_res.data or []

    # Fetch latest prediction per student
    preds_res = client.table("predictions") \
        .select("student_id, dropout_probability") \
        .order("created_at", desc=True) \
        .limit(500) \
        .execute()
    latest_preds: dict[str, dict] = {}
    for p in (preds_res.data or []):
        sid = p.get("student_id")
        if sid and sid not in latest_preds:
            latest_preds[sid] = p

    # Clear previous alerts and rebuild fresh
    new_alerts: list[Alert] = []

    for student in students:
        sid   = str(student.get("id"))
        sname = student.get("name") or f"Student {sid}"

        att  = float(student.get("attendance_rate") or 100)
        abs_ = int(student.get("num_absences")     or 0)
        exam = float(student.get("exam_score")     or 100)

        # Attendance drop
        if att < _thresholds.min_attendance:
            severity = "critical" if att < (_thresholds.min_attendance - 15) else "high"
            new_alerts.append(Alert(
                id=str(uuid.uuid4()), student_id=sid, student_name=sname,
                alert_type="attendance_drop", severity=severity,
                message=f"Attendance {att:.0f}% — below threshold of {_thresholds.min_attendance}%",
                threshold=f"{_thresholds.min_attendance}%", current_val=att,
                is_read=False, escalated=(severity == "critical"), created_at=now,
            ))

        # Absence spike
        if abs_ > _thresholds.max_absences:
            new_alerts.append(Alert(
                id=str(uuid.uuid4()), student_id=sid, student_name=sname,
                alert_type="absence_spike", severity="medium",
                message=f"{abs_} absences — exceeds threshold of {_thresholds.max_absences}",
                threshold=str(_thresholds.max_absences), current_val=float(abs_),
                is_read=False, escalated=False, created_at=now,
            ))

        # Exam fail
        if exam < _thresholds.min_exam_score:
            new_alerts.append(Alert(
                id=str(uuid.uuid4()), student_id=sid, student_name=sname,
                alert_type="exam_fail", severity="high",
                message=f"Exam score {exam:.0f} — below threshold of {_thresholds.min_exam_score}",
                threshold=str(_thresholds.min_exam_score), current_val=exam,
                is_read=False, escalated=False, created_at=now,
            ))

        # Dropout risk escalation
        pred = latest_preds.get(sid)
        if pred:
            prob = float(pred.get("dropout_probability") or 0)
            if prob > _thresholds.escalation_threshold:
                new_alerts.append(Alert(
                    id=str(uuid.uuid4()), student_id=sid, student_name=sname,
                    alert_type="dropout_risk", severity="critical",
                    message=f"Dropout probability {prob:.1f}% exceeds escalation threshold of {_thresholds.escalation_threshold}%",
                    threshold=f"{_thresholds.escalation_threshold}%", current_val=prob,
                    is_read=False, escalated=True, created_at=now,
                ))

    # Replace in-memory store with fresh results
    _alerts = new_alerts

    # Count unique students affected
    affected_students = len({a.student_id for a in new_alerts})

    return {
        "scanned":           len(students),
        "new_alerts":        len(new_alerts),
        "affected_students": affected_students,
        "message": (
            f"Scan complete. {len(new_alerts)} alert(s) across "
            f"{affected_students} student(s) out of {len(students)} scanned."
        ),
    }


# ── PATCH /alerts/{id}/read ────────────────────────────────────────────────────

@router.patch("/{alert_id}/read", summary="Mark alert as read")
async def mark_read(alert_id: str, current_user: dict = Depends(require_approved)):
    for a in _alerts:
        if a.id == alert_id:
            a.is_read = True
            return {"success": True}
    return {"success": False, "detail": "Alert not found"}


# ── POST /alerts/mark-all-read ────────────────────────────────────────────────

@router.post("/mark-all-read", summary="Mark all alerts as read")
async def mark_all_read(current_user: dict = Depends(require_approved)):
    for a in _alerts:
        a.is_read = True
    return {"success": True, "marked": len(_alerts)}


# ── POST /alerts/thresholds ───────────────────────────────────────────────────

@router.post("/thresholds", summary="Update alert thresholds")
async def update_thresholds(
    thresholds: AlertThresholds,
    current_user: dict = Depends(require_teacher_or_admin),
):
    global _thresholds
    _thresholds = thresholds
    return {"success": True, "thresholds": thresholds.model_dump()}


# ── GET /alerts/thresholds ────────────────────────────────────────────────────

@router.get("/thresholds", summary="Get current thresholds")
async def get_thresholds(current_user: dict = Depends(require_approved)):
    return _thresholds.model_dump()
