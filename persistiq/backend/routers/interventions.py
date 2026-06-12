"""
Feature 8: Intervention Tracking System — Supabase-backed
GET    /interventions              — list all interventions
POST   /interventions              — log a new intervention
PATCH  /interventions/{id}         — update status/outcome
DELETE /interventions/{id}         — remove intervention
GET    /interventions/student/{id} — interventions for one student
"""
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Path
from schemas import Intervention, CreateIntervention, UpdateIntervention, InterventionsResponse
from utils.auth import require_approved, require_teacher_or_admin
from utils.supabase_client import get_supabase_admin

router = APIRouter(prefix="/interventions", tags=["Interventions"])

# In-memory cache — used by forecasting module to check active interventions
# Refreshed on every list call
_store: list[Intervention] = []


def _row_to_intervention(row: dict) -> Intervention:
    return Intervention(
        id=row["id"],
        student_id=row.get("student_id", ""),
        student_name=row.get("student_name"),
        intervention_type=row.get("intervention_type", "mentoring"),
        status=row.get("status", "planned"),
        description=row.get("description", ""),
        assigned_to=row.get("assigned_to"),
        started_at=row.get("started_at"),
        completed_at=row.get("completed_at"),
        outcome_notes=row.get("outcome_notes"),
        risk_before=row.get("risk_before"),
        risk_after=row.get("risk_after"),
        created_at=row.get("created_at", datetime.now(timezone.utc).isoformat()),
    )


# ── GET /interventions ─────────────────────────────────────────────────────────

@router.get("", response_model=InterventionsResponse, summary="List all interventions")
async def list_interventions(current_user: dict = Depends(require_approved)):
    global _store
    client = get_supabase_admin()

    res = client.table("interventions").select("*").order("created_at", desc=True).execute()
    rows = res.data or []

    interventions = [_row_to_intervention(r) for r in rows]
    _store = interventions  # refresh in-memory cache for forecasting

    ongoing   = sum(1 for i in interventions if i.status == "ongoing")
    completed = sum(1 for i in interventions if i.status == "completed")

    return InterventionsResponse(
        total=len(interventions),
        ongoing=ongoing,
        completed=completed,
        interventions=interventions,
    )


# ── POST /interventions ────────────────────────────────────────────────────────

@router.post("", response_model=Intervention, summary="Log a new intervention")
async def create_intervention(
    payload: CreateIntervention,
    current_user: dict = Depends(require_teacher_or_admin),
):
    client = get_supabase_admin()
    now = datetime.now(timezone.utc).isoformat()

    row = {
        "id":                str(uuid.uuid4()),
        "student_id":        payload.student_id,
        "student_name":      payload.student_name,
        "intervention_type": payload.intervention_type,
        "status":            "planned",
        "description":       payload.description,
        "assigned_to":       payload.assigned_to,
        "started_at":        None,
        "completed_at":      None,
        "outcome_notes":     None,
        "risk_before":       payload.risk_before,
        "risk_after":        None,
        "created_at":        now,
    }

    res = client.table("interventions").insert(row).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Failed to save intervention.")

    return _row_to_intervention(res.data[0])


# ── PATCH /interventions/{id} ──────────────────────────────────────────────────

@router.patch("/{intervention_id}", response_model=Intervention, summary="Update intervention status/outcome")
async def update_intervention(
    intervention_id: str = Path(...),
    payload: UpdateIntervention = ...,
    current_user: dict = Depends(require_teacher_or_admin),
):
    client = get_supabase_admin()
    now = datetime.now(timezone.utc).isoformat()

    updates = {}
    if payload.status:
        updates["status"] = payload.status
        if payload.status == "completed":
            updates["completed_at"] = now
        elif payload.status == "ongoing":
            updates["started_at"] = now
    if payload.outcome_notes is not None:
        updates["outcome_notes"] = payload.outcome_notes
    if payload.risk_after is not None:
        updates["risk_after"] = payload.risk_after

    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update.")

    res = client.table("interventions").update(updates).eq("id", intervention_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Intervention not found.")

    return _row_to_intervention(res.data[0])


# ── DELETE /interventions/{id} ────────────────────────────────────────────────

@router.delete("/{intervention_id}", summary="Delete an intervention")
async def delete_intervention(
    intervention_id: str = Path(...),
    current_user: dict = Depends(require_teacher_or_admin),
):
    client = get_supabase_admin()

    check = client.table("interventions").select("id").eq("id", intervention_id).execute()
    if not check.data:
        raise HTTPException(status_code=404, detail="Intervention not found.")

    client.table("interventions").delete().eq("id", intervention_id).execute()
    return {"success": True, "deleted_id": intervention_id}


# ── GET /interventions/student/{id} ───────────────────────────────────────────

@router.get("/student/{student_id}", summary="Interventions for a specific student")
async def student_interventions(
    student_id: str = Path(...),
    current_user: dict = Depends(require_approved),
):
    client = get_supabase_admin()

    res = client.table("interventions") \
        .select("*") \
        .eq("student_id", student_id) \
        .order("created_at", desc=True) \
        .execute()

    interventions = [_row_to_intervention(r) for r in (res.data or [])]
    return {
        "student_id":    student_id,
        "count":         len(interventions),
        "interventions": interventions,
    }
