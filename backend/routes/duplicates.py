"""
Duplicate Complaint Review Routes for CivicTrack (FastAPI)
Allows Supervisors to inspect and resolve rule-based duplicate suggestions side-by-side.
"""

from fastapi import APIRouter, Depends, HTTPException, status

from database import execute_query, fetch_all, fetch_one
from schemas import DuplicateResolveRequest
from services.auth_helpers import require_roles

router = APIRouter()


@router.get("")
def get_duplicate_reviews(
    decision: str = "pending",
    user: dict = Depends(require_roles("supervisor", "admin")),
):
    """
    Returns list of duplicate suggestions needing review,
    joining details of both Complaint 1 and Complaint 2 side-by-side.
    """
    sql = """
        SELECT dr.id as review_id, dr.similarity_score, dr.decision, dr.notes as review_notes, dr.created_at,
               c1.id as c1_id, c1.tracking_id as c1_tracking_id, c1.title as c1_title,
               c1.description as c1_description, c1.status as c1_status, c1.category as c1_category,
               c1.location_text as c1_location, c1.created_at as c1_created_at,
               c2.id as c2_id, c2.tracking_id as c2_tracking_id, c2.title as c2_title,
               c2.description as c2_description, c2.status as c2_status, c2.category as c2_category,
               c2.location_text as c2_location, c2.created_at as c2_created_at,
               u.name as reviewer_name
        FROM duplicate_reviews dr
        JOIN complaints c1 ON dr.complaint_id = c1.id
        JOIN complaints c2 ON dr.possible_duplicate_id = c2.id
        LEFT JOIN users u ON dr.reviewed_by = u.id
        WHERE 1=1
    """
    params = []
    if decision and decision != "all":
        sql += " AND dr.decision = %s"
        params.append(decision)

    sql += " ORDER BY dr.created_at DESC"

    reviews = fetch_all(sql, tuple(params))
    return {
        "success": True,
        "count": len(reviews),
        "reviews": reviews,
    }


@router.post("/{review_id}/resolve")
def resolve_duplicate(
    review_id: int,
    payload: DuplicateResolveRequest,
    user: dict = Depends(require_roles("supervisor", "admin")),
):
    """
    Supervisor resolution: Mark as 'confirmed_duplicate' or 'false_positive'.
    If confirmed, marks the newer complaint as Rejected and adds an audit trail.
    """
    decision = payload.decision.strip()
    notes = payload.notes.strip()

    if decision not in ("confirmed_duplicate", "false_positive"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid decision. Must be 'confirmed_duplicate' or 'false_positive'.",
        )

    review = fetch_one("SELECT * FROM duplicate_reviews WHERE id = %s", (review_id,))
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Duplicate review record not found.",
        )

    execute_query(
        """UPDATE duplicate_reviews
           SET decision = %s, reviewed_by = %s, notes = %s
           WHERE id = %s""",
        (decision, user["id"], notes or f"Marked as {decision} by supervisor", review_id),
    )

    if decision == "confirmed_duplicate":
        c2 = fetch_one("SELECT tracking_id FROM complaints WHERE id = %s", (review["possible_duplicate_id"],))
        ref_tracking = c2["tracking_id"] if c2 else "an earlier complaint"

        dup_note = f"Identified as duplicate of {ref_tracking} by supervisor {user['name']}. {notes}".strip()
        execute_query(
            """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
               VALUES (%s, %s, 'Reported', 'Rejected', %s, NOW())""",
            (review["complaint_id"], user["id"], dup_note),
        )
        execute_query(
            """UPDATE complaints
               SET status = 'Rejected', rejection_reason = %s, updated_at = NOW()
               WHERE id = %s""",
            (f"Duplicate of {ref_tracking}", review["complaint_id"]),
        )

    return {
        "success": True,
        "message": f"Duplicate review updated successfully as '{decision}'.",
    }
