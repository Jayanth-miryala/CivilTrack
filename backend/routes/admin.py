"""
Administrator Routes for CivicTrack (FastAPI)
Handles Officer/Supervisor account creation, activating/deactivating accounts,
and reviewing system-wide audit history.
"""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from werkzeug.security import generate_password_hash

from database import execute_query, fetch_all, fetch_one
from schemas import CreateStaffUserRequest
from services.auth_helpers import require_roles

router = APIRouter()


@router.get("/users")
def list_users(
    role: Optional[str] = None,
    search: str = "",
    admin_user: dict = Depends(require_roles("admin")),
):
    """Returns list of users filtered by role or search term."""
    search = search.strip()

    sql = """
        SELECT u.id, u.name, u.email, u.role, u.department_id, u.is_active, u.created_at,
               d.name as department_name,
               (SELECT COUNT(*) FROM complaints WHERE assigned_officer_id = u.id) as assigned_count
        FROM users u
        LEFT JOIN departments d ON u.department_id = d.id
        WHERE 1=1
    """
    params = []
    if role and role != "all":
        sql += " AND u.role = %s"
        params.append(role)

    if search:
        sql += " AND (u.name LIKE %s OR u.email LIKE %s)"
        params.extend([f"%{search}%", f"%{search}%"])

    sql += " ORDER BY u.created_at DESC"

    users = fetch_all(sql, tuple(params))
    return {
        "success": True,
        "count": len(users),
        "users": users,
    }


@router.post("/officers", status_code=status.HTTP_201_CREATED)
def create_staff_user(
    payload: CreateStaffUserRequest,
    admin_user: dict = Depends(require_roles("admin")),
):
    """
    Admin endpoint to create Department Officer or Supervisor accounts.
    Enforces department assignment for officers.
    """
    name = payload.name.strip()
    email = payload.email.strip().lower()
    password = payload.password
    role = payload.role.strip()
    department_id = payload.department_id

    if len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name is required.",
        )
    if not email or "@" not in email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid email is required.",
        )
    if len(password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters.",
        )
    if role not in ("officer", "supervisor"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role must be 'officer' or 'supervisor'.",
        )
    if role == "officer" and not department_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Department must be assigned for officers.",
        )

    existing = fetch_one("SELECT id FROM users WHERE email = %s", (email,))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    hashed_pw = generate_password_hash(password)
    user_id = execute_query(
        """INSERT INTO users (name, email, password_hash, role, department_id, is_active, created_at)
           VALUES (%s, %s, %s, %s, %s, TRUE, NOW())""",
        (name, email, hashed_pw, role, department_id if role == "officer" else None),
    )

    return {
        "success": True,
        "message": f"{role.capitalize()} account created successfully.",
        "user_id": user_id,
    }


@router.patch("/users/{user_id}/toggle-status")
def toggle_user_status(
    user_id: int,
    admin_user: dict = Depends(require_roles("admin")),
):
    """Admin endpoint to activate or deactivate a user account."""
    target_user = fetch_one("SELECT id, name, role, is_active FROM users WHERE id = %s", (user_id,))
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    if target_user["role"] == "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot deactivate Administrator accounts.",
        )

    new_status = not bool(target_user["is_active"])
    execute_query("UPDATE users SET is_active = %s WHERE id = %s", (new_status, user_id))

    action_text = "activated" if new_status else "deactivated"
    return {
        "success": True,
        "message": f"User '{target_user['name']}' has been {action_text}.",
        "is_active": new_status,
    }


@router.get("/audit-logs")
def get_audit_logs(
    limit: int = 50,
    user: dict = Depends(require_roles("admin", "supervisor")),
):
    """Returns recent system-wide status history events."""
    sql = """
        SELECT h.id, h.old_status, h.new_status, h.note, h.created_at,
               c.tracking_id, c.title as complaint_title,
               u.name as actor_name, u.role as actor_role
        FROM complaint_history h
        JOIN complaints c ON h.complaint_id = c.id
        JOIN users u ON h.changed_by = u.id
        ORDER BY h.created_at DESC
        LIMIT %s
    """
    logs = fetch_all(sql, (limit,))
    return {
        "success": True,
        "count": len(logs),
        "audit_logs": logs,
    }
