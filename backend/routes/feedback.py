"""
Citizen Feedback and Rating Routes for CivicTrack (FastAPI)
Allows citizens to evaluate the resolution quality once an issue is completed.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse

from database import execute_query, fetch_one
from schemas import FeedbackRequest
from services.auth_helpers import get_current_user

router = APIRouter()


@router.post("/{complaint_id}/feedback", status_code=status.HTTP_201_CREATED)
def submit_feedback(
    complaint_id: int,
    payload: FeedbackRequest,
    user: dict = Depends(get_current_user),
):
    """
    Submits citizen feedback for a Resolved or Verified complaint.
    Only the complaint owner (citizen) can submit feedback.
    """
    if user["role"] != "citizen":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only citizens can submit feedback.",
        )

    complaint = fetch_one("SELECT * FROM complaints WHERE id = %s", (complaint_id,))
    if not complaint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Complaint not found.",
        )

    if complaint["citizen_id"] != user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only rate your own complaints.",
        )

    if complaint["status"] not in ("Resolved", "Verified"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Feedback can only be submitted for Resolved or Verified complaints.",
        )

    rating = payload.rating
    comments = payload.comments.strip()

    # Check if feedback already submitted (update returns 200)
    existing = fetch_one("SELECT id FROM feedback WHERE complaint_id = %s", (complaint_id,))
    if existing:
        execute_query(
            "UPDATE feedback SET rating = %s, comments = %s WHERE id = %s",
            (rating, comments, existing["id"]),
        )
        return JSONResponse(
            status_code=status.HTTP_200_OK,
            content={"success": True, "message": "Feedback updated successfully."},
        )

    # Insert new feedback (returns 201)
    new_id = execute_query(
        "INSERT INTO feedback (complaint_id, citizen_id, rating, comments, created_at) VALUES (%s, %s, %s, %s, NOW())",
        (complaint_id, user["id"], rating, comments),
    )

    return {
        "success": True,
        "message": "Thank you for your feedback! It helps improve civic services.",
        "feedback_id": new_id,
    }
