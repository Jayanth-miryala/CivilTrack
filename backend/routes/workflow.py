"""
Workflow and Status Transition Routes for CivicTrack (FastAPI)
Enforces role-based state machine transitions:
  Reported -> Assigned -> In Progress -> Resolved -> Verified
  + Reopened, Rejected
Maintains complete audit history in complaint_history.
"""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status

from database import execute_query, fetch_one
from schemas import (
    AssignComplaintRequest,
    EscalateComplaintRequest,
    ReopenComplaintRequest,
)
from services.auth_helpers import get_current_user, require_roles
from services.upload_helpers import save_uploaded_image

router = APIRouter()

# Permitted state transitions dictionary
VALID_TRANSITIONS = {
    "Reported": ["Assigned", "In Progress", "Rejected"],
    "Assigned": ["In Progress", "Rejected"],
    "In Progress": ["In Progress", "Resolved", "Rejected"],
    "Resolved": ["Verified", "Reopened"],
    "Reopened": ["In Progress", "Assigned", "Rejected"],
    "Rejected": ["Assigned", "In Progress"],  # Can be re-evaluated by supervisor
}


@router.patch("/{complaint_id}/status")
def update_status(
    complaint_id: int,
    # Using Form + File(None) matches the React frontend's multipart/form-data request.
    status_value: str = Form("", alias="status"),
    note: str = Form(""),
    rejection_reason: str = Form(""),
    resolution_image: Optional[UploadFile] = File(None),
    user: dict = Depends(get_current_user),
):
    """
    Updates the complaint status with role validation and audit history recording.
    Supports resolution photo upload when marking status as 'Resolved'.
    """
    role = user["role"]
    new_status = status_value.strip()
    note = note.strip()
    rejection_reason = rejection_reason.strip()

    if not new_status:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New status is required.",
        )

    # Fetch existing complaint
    complaint = fetch_one("SELECT * FROM complaints WHERE id = %s", (complaint_id,))
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    current_status = complaint["status"]

    # 1. Role Authorization Checks
    if role == "citizen":
        if new_status != "Reopened":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Citizens cannot change status directly, except to Reopen a resolved issue.",
            )
        if complaint["citizen_id"] != user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only reopen your own complaints.",
            )

    elif role == "officer":
        if complaint["department_id"] != user["department_id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only update complaints within your assigned department.",
            )
        if new_status == "Verified":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only a Supervisor can verify and close complaints.",
            )

    # 2. State Machine Validation
    allowed_next = VALID_TRANSITIONS.get(current_status, [])
    if new_status not in allowed_next:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid transition: Cannot move from '{current_status}' to '{new_status}'. Allowed: {', '.join(allowed_next)}",
        )

    # 3. Handle Resolution Photo when status is Resolved
    saved_resolution_img = complaint.get("resolution_image")
    if new_status == "Resolved" and resolution_image and resolution_image.filename:
        saved_resolution_img = save_uploaded_image(resolution_image, prefix="resolution")

    # 4. Mandatory Rejection Reason
    if new_status == "Rejected" and not rejection_reason and not note:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A rejection reason is required when rejecting a complaint.",
        )

    final_reason = (rejection_reason or note) if new_status == "Rejected" else complaint.get("rejection_reason")
    resolved_time = datetime.now() if new_status == "Resolved" else complaint.get("resolved_at")

    # If an officer accepts an assigned complaint into In Progress, assign officer if unassigned
    assigned_officer_id = complaint.get("assigned_officer_id")
    if role == "officer" and not assigned_officer_id:
        assigned_officer_id = user["id"]

    # 5. Update complaints table
    execute_query(
        """UPDATE complaints
           SET status = %s,
               resolution_image = %s,
               assigned_officer_id = %s,
               rejection_reason = %s,
               resolved_at = %s,
               updated_at = NOW()
           WHERE id = %s""",
        (new_status, saved_resolution_img, assigned_officer_id, final_reason, resolved_time, complaint_id),
    )

    # 6. Audit Trail Logging in complaint_history
    history_note = note or f"Status changed from {current_status} to {new_status} by {user['name']} ({role})."
    execute_query(
        """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
           VALUES (%s, %s, %s, %s, %s, NOW())""",
        (complaint_id, user["id"], current_status, new_status, history_note),
    )

    return {
        "success": True,
        "message": f"Complaint status updated to '{new_status}' successfully.",
        "status": new_status,
        "resolution_image": saved_resolution_img,
    }


@router.patch("/{complaint_id}/assign")
def assign_complaint(
    complaint_id: int,
    payload: AssignComplaintRequest,
    user: dict = Depends(require_roles("supervisor", "admin")),
):
    """
    Supervisor/Admin endpoint: Assigns or reassigns a complaint to a department or officer.
    """
    department_id = payload.department_id
    officer_id = payload.officer_id
    note = payload.note.strip()

    complaint = fetch_one("SELECT * FROM complaints WHERE id = %s", (complaint_id,))
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    updates = []
    params = []
    change_descriptions = []

    if department_id:
        dept = fetch_one("SELECT name FROM departments WHERE id = %s", (department_id,))
        if dept:
            updates.append("department_id = %s")
            params.append(department_id)
            change_descriptions.append(f"Department: {dept['name']}")

    if officer_id is not None:
        if officer_id == 0:
            updates.append("assigned_officer_id = NULL")
            change_descriptions.append("Officer unassigned")
        else:
            officer = fetch_one("SELECT name FROM users WHERE id = %s AND role = 'officer'", (officer_id,))
            if officer:
                updates.append("assigned_officer_id = %s")
                params.append(officer_id)
                change_descriptions.append(f"Officer: {officer['name']}")

    new_status = complaint["status"]
    if complaint["status"] == "Reported":
        updates.append("status = 'Assigned'")
        new_status = "Assigned"

    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No assignment changes specified.",
        )

    params.append(complaint_id)
    execute_query(f"UPDATE complaints SET {', '.join(updates)}, updated_at = NOW() WHERE id = %s", tuple(params))

    # Log in history
    hist_note = f"Assignment updated by {user['name']}: {', '.join(change_descriptions)}. {note}".strip()
    execute_query(
        """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
           VALUES (%s, %s, %s, %s, %s, NOW())""",
        (complaint_id, user["id"], complaint["status"], new_status, hist_note),
    )

    return {
        "success": True,
        "message": "Complaint assignment updated successfully.",
    }


@router.post("/{complaint_id}/escalate")
def escalate_complaint(
    complaint_id: int,
    payload: EscalateComplaintRequest,
    user: dict = Depends(require_roles("supervisor", "admin")),
):
    """
    Supervisor/Admin endpoint: Flags an overdue complaint as Escalated and adds an alert note.
    """
    note = payload.note.strip() or "Complaint escalated due to SLA delay."

    complaint = fetch_one("SELECT * FROM complaints WHERE id = %s", (complaint_id,))
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    execute_query(
        "UPDATE complaints SET is_escalated = TRUE, updated_at = NOW() WHERE id = %s",
        (complaint_id,),
    )

    execute_query(
        """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
           VALUES (%s, %s, %s, %s, %s, NOW())""",
        (complaint_id, user["id"], complaint["status"], complaint["status"], f"[ESCALATED] {note}"),
    )

    return {
        "success": True,
        "message": "Complaint has been escalated successfully.",
    }


@router.post("/{complaint_id}/reopen")
def reopen_complaint(
    complaint_id: int,
    payload: ReopenComplaintRequest,
    user: dict = Depends(get_current_user),
):
    """
    Citizen or Supervisor endpoint to reopen a complaint if the resolution is unsatisfactory.
    """
    reason = payload.reason.strip()
    if not reason or len(reason) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a clear reason for reopening (minimum 5 characters).",
        )

    complaint = fetch_one("SELECT * FROM complaints WHERE id = %s", (complaint_id,))
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    if user["role"] == "citizen" and complaint["citizen_id"] != user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only reopen your own complaints.",
        )

    if complaint["status"] not in ("Resolved", "Verified"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only Resolved or Verified complaints can be reopened.",
        )

    old_status = complaint["status"]
    execute_query(
        "UPDATE complaints SET status = 'Reopened', updated_at = NOW() WHERE id = %s",
        (complaint_id,),
    )

    execute_query(
        """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
           VALUES (%s, %s, %s, 'Reopened', %s, NOW())""",
        (complaint_id, user["id"], old_status, f"Reopened by {user['name']}: {reason}"),
    )

    return {
        "success": True,
        "message": "Complaint reopened. It will be re-investigated by the department.",
    }
