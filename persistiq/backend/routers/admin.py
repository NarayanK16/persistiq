"""
Admin API routes.
GET  /admin/users          — List all users with approval status
PATCH /admin/approve/{id}  — Toggle user approval
PATCH /admin/role/{id}     — Change user role
"""

from fastapi import APIRouter, Depends, HTTPException, Path

from schemas import AdminUsersResponse, UserProfile, ApprovalUpdate
from utils.auth import require_admin
from utils.supabase_client import get_all_profiles, toggle_user_approval, get_supabase_admin

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/users", response_model=AdminUsersResponse, summary="Fetch all registered users")
async def list_users(admin: dict = Depends(require_admin)):
    """
    Returns all registered users with their role and approval status.
    Only the Admin (Narayan) can access this endpoint.
    """
    profiles = await get_all_profiles()

    user_list = [UserProfile(**p) for p in profiles]
    pending = sum(1 for u in user_list if not u.is_approved)

    return AdminUsersResponse(
        total=len(user_list),
        pending_count=pending,
        users=user_list,
    )


@router.patch("/approve/{user_id}", summary="Toggle user approval status")
async def approve_user(
    user_id: str = Path(..., description="Supabase user UUID"),
    body: ApprovalUpdate = ...,
    admin: dict = Depends(require_admin),
):
    """
    Toggle the `is_approved` boolean for a user.
    Sets to True to grant access, False to revoke.
    """
    result = await toggle_user_approval(user_id, body.is_approved)
    if not result:
        raise HTTPException(status_code=404, detail="User not found.")

    action = "approved" if body.is_approved else "revoked"
    return {
        "success": True,
        "message": f"User {user_id} has been {action}.",
        "user": result,
    }


@router.patch("/role/{user_id}", summary="Change user role")
async def change_role(
    user_id: str = Path(..., description="Supabase user UUID"),
    role: str = ...,
    admin: dict = Depends(require_admin),
):
    """Update a user's role. Valid roles: student, teacher, admin."""
    valid_roles = {"student", "teacher", "admin"}
    if role not in valid_roles:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid role '{role}'. Must be one of: {valid_roles}",
        )

    client = get_supabase_admin()
    res = client.table("profiles").update({"role": role}).eq("id", user_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="User not found.")

    return {"success": True, "message": f"User role updated to '{role}'.", "user": res.data[0]}


@router.delete("/users/{user_id}", summary="Delete a user account")
async def delete_user(
    user_id: str = Path(..., description="Supabase user UUID"),
    admin: dict = Depends(require_admin),
):
    """Hard-delete a user from both auth and profiles table."""
    client = get_supabase_admin()
    # Delete from profiles first (FK cascade handles predictions)
    client.table("profiles").delete().eq("id", user_id).execute()
    # Delete from Supabase Auth
    client.auth.admin.delete_user(user_id)
    return {"success": True, "message": f"User {user_id} deleted."}
