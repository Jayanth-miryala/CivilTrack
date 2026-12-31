"""
Complaint Management Routes for CivicTrack (FastAPI)
Handles complaint submission, image upload, tracking, filtering, and role-based viewing.
Includes rule-based duplicate warnings and automatic department routing.
"""

from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse

from config import Config
from database import execute_query, fetch_all, fetch_one
from schemas import DuplicateCheckRequest
from services.auth_helpers import get_current_user, get_optional_user
from services.duplicate_detector import find_potential_duplicates
from services.routing import (
    calculate_deadline,
    generate_tracking_id,
    get_department_for_category,
    get_sla_status,
)
from services.upload_helpers import save_uploaded_image

router = APIRouter()


def _parse_optional_float(value: Optional[str]) -> Optional[float]:
    """Safely parse optional latitude/longitude values sent as Form strings."""
    if value is None:
        return None
    cleaned = str(value).strip()
    if cleaned in ("", "null", "None"):
        return None
    try:
        return float(cleaned)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Latitude and longitude must be valid numbers.",
        )


# NOTE: Define /uploads/... and /check-duplicates BEFORE /{identifier}
# so FastAPI does not mistake "uploads" or "check-duplicates" for a tracking ID.

@router.get("/uploads/{filename:path}")
def serve_upload(filename: str):
    """
    Safely serves uploaded complaint and resolution photographs.
    Checks that the resolved path stays inside UPLOAD_FOLDER (prevents path traversal).
    """
    uploads_root = Path(Config.UPLOAD_FOLDER).resolve()
    file_path = (uploads_root / filename).resolve()

    if uploads_root not in file_path.parents or not file_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Uploaded file not found.",
        )
    return FileResponse(file_path)


@router.post("/check-duplicates")
def check_duplicates_endpoint(
    payload: DuplicateCheckRequest,
    user: dict = Depends(get_current_user),
):
    """
    Rule-based duplicate check called before or during complaint submission.
    Returns any matching open issues in the area.
    """
    category = payload.category.strip()
    title = payload.title.strip()
    description = payload.description.strip()
    location_text = payload.location_text.strip()

    if not category or not title:
        return {"success": True, "duplicates": []}

    matches = find_potential_duplicates(
        category=category,
        title=title,
        description=description,
        location_text=location_text,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )

    return {
        "success": True,
        "count": len(matches),
        "duplicates": matches,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_complaint(
    # Form(...) reads multipart/form-data fields (required when uploading an image file).
    title: str = Form(""),
    description: str = Form(""),
    category: str = Form(""),
    severity: str = Form("Medium"),
    location_text: str = Form(""),
    latitude: Optional[str] = Form(None),
    longitude: Optional[str] = Form(None),
    # UploadFile + File(None) handles the optional uploaded image safely.
    complaint_image: Optional[UploadFile] = File(None),
    user: dict = Depends(get_current_user),
):
    """
    Submits a new civic complaint (multipart/form-data).
    - Validates inputs
    - Uploads photo safely
    - Automatically maps department using simple rule dictionary
    - Calculates SLA deadline
    - Flags potential duplicates for supervisor review
    - Creates initial status history
    """
    if user["role"] != "citizen":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Citizens can submit complaints.",
        )

    title = title.strip()
    description = description.strip()
    category = category.strip()
    severity = severity.strip() or "Medium"
    location_text = location_text.strip()
    parsed_lat = _parse_optional_float(latitude)
    parsed_lon = _parse_optional_float(longitude)

    # Input validation
    if not title or len(title) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Title must be at least 5 characters long.",
        )
    if not description or len(description) < 10:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a detailed description (minimum 10 characters).",
        )
    if not category:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please select a valid complaint category.",
        )
    if severity not in ("Low", "Medium", "High"):
        severity = "Medium"
    if not location_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please specify the issue location.",
        )

    # Handle optional image upload
    saved_filename = None
    if complaint_image and complaint_image.filename:
        saved_filename = save_uploaded_image(complaint_image, prefix="complaint")

    # 1. Rule-Based Department Routing
    dept_name = get_department_for_category(category)
    dept_row = fetch_one("SELECT id FROM departments WHERE name = %s", (dept_name,))
    department_id = dept_row["id"] if dept_row else None

    # 2. Rule-Based Deadline Calculation
    deadline = calculate_deadline(severity)

    # 3. Generate unique human-readable tracking ID
    tracking_id = generate_tracking_id()

    # 4. Save complaint in MySQL
    initial_status = "Assigned" if department_id else "Reported"

    complaint_id = execute_query(
        """INSERT INTO complaints
           (tracking_id, citizen_id, title, description, category, severity, status,
            department_id, location_text, latitude, longitude, complaint_image, deadline, created_at)
           VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())""",
        (
            tracking_id,
            user["id"],
            title,
            description,
            category,
            severity,
            initial_status,
            department_id,
            location_text,
            parsed_lat,
            parsed_lon,
            saved_filename,
            deadline,
        ),
    )

    if not complaint_id:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not save complaint. Please try again.",
        )

    # 5. Create initial audit trail history record
    history_note = f"Complaint submitted by citizen. Auto-assigned to {dept_name} department."
    execute_query(
        """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
           VALUES (%s, %s, 'Reported', %s, %s, NOW())""",
        (complaint_id, user["id"], initial_status, history_note),
    )

    # 6. Rule-Based Duplicate Detection
    potential_duplicates = find_potential_duplicates(
        category=category,
        title=title,
        description=description,
        location_text=location_text,
        latitude=parsed_lat,
        longitude=parsed_lon,
        exclude_id=complaint_id,
    )

    # Record any detected duplicate pairs into duplicate_reviews table for supervisor
    for dup in potential_duplicates:
        execute_query(
            """INSERT INTO duplicate_reviews (complaint_id, possible_duplicate_id, similarity_score, decision, notes)
               VALUES (%s, %s, %s, 'pending', %s)""",
            (complaint_id, dup["complaint"]["id"], dup["similarity_score"], dup["reason"]),
        )

    return {
        "success": True,
        "message": "Complaint submitted and routed successfully.",
        "tracking_id": tracking_id,
        "complaint_id": complaint_id,
        "department": dept_name,
        "deadline": deadline.isoformat(),
        "potential_duplicates": [
            {
                "tracking_id": d["complaint"]["tracking_id"],
                "title": d["complaint"]["title"],
                "status": d["complaint"]["status"],
                "similarity_score": d["similarity_score"],
                "reason": d["reason"],
            }
            for d in potential_duplicates
        ],
    }


@router.get("")
def get_complaints(
    # Simple query parameters (replaces Flask's `request.args.get(...)`)
    status: Optional[str] = None,
    category: Optional[str] = None,
    severity: Optional[str] = None,
    department_id: Optional[str] = None,
    search: str = "",
    overdue: Optional[str] = None,
    user: dict = Depends(get_current_user),
):
    """
    List complaints filtered by role and query params:
    - Citizens: Only their own complaints
    - Officers: Only their department complaints
    - Supervisors / Admin: All complaints across departments
    """
    role = user["role"]
    search = search.strip()

    base_sql = """
        SELECT c.*,
               d.name AS department_name,
               u.name AS citizen_name,
               u.email AS citizen_email,
               o.name AS assigned_officer_name,
               fb.rating AS feedback_rating,
               fb.comments AS feedback_comments
        FROM complaints c
        LEFT JOIN departments d ON c.department_id = d.id
        LEFT JOIN users u ON c.citizen_id = u.id
        LEFT JOIN users o ON c.assigned_officer_id = o.id
        LEFT JOIN feedback fb ON c.id = fb.complaint_id
        WHERE 1=1
    """
    params = []

    # 1. Role-based isolation
    if role == "citizen":
        base_sql += " AND c.citizen_id = %s"
        params.append(user["id"])
    elif role == "officer":
        if not user["department_id"]:
            return {"success": True, "complaints": []}
        base_sql += " AND c.department_id = %s"
        params.append(user["department_id"])

    # 2. Query filter parameters
    if status and status != "All":
        base_sql += " AND c.status = %s"
        params.append(status)

    if category and category != "All":
        base_sql += " AND c.category = %s"
        params.append(category)

    if severity and severity != "All":
        base_sql += " AND c.severity = %s"
        params.append(severity)

    if department_id and department_id != "All" and role in ("supervisor", "admin"):
        base_sql += " AND c.department_id = %s"
        params.append(department_id)

    if search:
        base_sql += " AND (c.tracking_id LIKE %s OR c.title LIKE %s OR c.location_text LIKE %s)"
        search_pattern = f"%{search}%"
        params.extend([search_pattern, search_pattern, search_pattern])

    base_sql += " ORDER BY c.created_at DESC"

    rows = fetch_all(base_sql, tuple(params))

    # Add dynamic SLA status to each complaint
    for row in rows:
        row["sla"] = get_sla_status(row.get("deadline"), row.get("status"))

    if overdue == "true":
        rows = [r for r in rows if r["sla"]["is_overdue"]]

    return {
        "success": True,
        "count": len(rows),
        "complaints": rows,
    }


@router.get("/{identifier}")
def get_complaint_details(
    identifier: str,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    """
    Fetch complaint details by database ID (integer) or tracking ID (string).
    Allows public tracking lookup with limited sensitive details, or full details if authorized.
    """
    is_id = identifier.isdigit()
    condition = "c.id = %s" if is_id else "c.tracking_id = %s"

    sql = f"""
        SELECT c.*,
               d.name AS department_name,
               u.name AS citizen_name,
               u.email AS citizen_email,
               o.name AS assigned_officer_name,
               fb.rating AS feedback_rating,
               fb.comments AS feedback_comments
        FROM complaints c
        LEFT JOIN departments d ON c.department_id = d.id
        LEFT JOIN users u ON c.citizen_id = u.id
        LEFT JOIN users o ON c.assigned_officer_id = o.id
        LEFT JOIN feedback fb ON c.id = fb.complaint_id
        WHERE {condition}
    """
    complaint = fetch_one(sql, (identifier,))

    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    # Calculate SLA status
    complaint["sla"] = get_sla_status(complaint.get("deadline"), complaint.get("status"))

    # Fetch status history
    history = fetch_all(
        """SELECT h.id, h.old_status, h.new_status, h.note, h.created_at,
                  u.name as changed_by_name, u.role as changed_by_role
           FROM complaint_history h
           LEFT JOIN users u ON h.changed_by = u.id
           WHERE h.complaint_id = %s
           ORDER BY h.created_at ASC""",
        (complaint["id"],),
    )
    complaint["history"] = history

    # Check authorization if authenticated
    if current_user:
        if current_user["role"] == "citizen" and complaint["citizen_id"] != current_user["id"]:
            complaint["citizen_email"] = "***"
        elif current_user["role"] == "officer" and complaint["department_id"] != current_user["department_id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to view complaints outside your department.",
            )

    return {
        "success": True,
        "complaint": complaint,
    }
