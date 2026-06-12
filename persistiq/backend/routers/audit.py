"""Feature 14: Audit Logging System — Supabase-backed"""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from schemas import AuditLog, AuditLogsResponse
from utils.auth import require_teacher_or_admin
from utils.supabase_client import get_supabase_admin

router = APIRouter(prefix="/audit", tags=["Audit"])


def log_action(action: str, actor: dict, target_id: str = None, target_type: str = None, details: dict = None):
    """
    Utility — call from any router to persist an audit entry to Supabase.
    Safe to call without awaiting (fire-and-forget style).
    """
    try:
        client = get_supabase_admin()
        client.table("audit_logs").insert({
            "action":      action,
            "actor_id":    actor.get("user_id"),
            "actor_email": actor.get("email"),
            "actor_role":  actor.get("role"),
            "target_id":   target_id,
            "target_type": target_type,
            "details":     details or {},
        }).execute()
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"Audit log write failed: {e}")


@router.get("", response_model=AuditLogsResponse, summary="Get audit logs from Supabase")
async def get_logs(
    limit: int = Query(100, le=500),
    action_filter: str = Query(None, description="Filter by action type"),
    current_user: dict = Depends(require_teacher_or_admin),
):
    client = get_supabase_admin()

    query = client.table("audit_logs").select("*").order("created_at", desc=True).limit(limit)

    if action_filter:
        query = query.eq("action", action_filter)

    res = query.execute()
    rows = res.data or []

    logs = [
        AuditLog(
            id=str(r.get("id", "")),
            action=r.get("action", ""),
            actor_id=r.get("actor_id"),
            actor_email=r.get("actor_email"),
            actor_role=r.get("actor_role"),
            target_id=r.get("target_id"),
            target_type=r.get("target_type"),
            details=r.get("details"),
            ip_address=r.get("ip_address"),
            created_at=r.get("created_at", datetime.now(timezone.utc).isoformat()),
        )
        for r in rows
    ]

    return AuditLogsResponse(total=len(logs), logs=logs)
