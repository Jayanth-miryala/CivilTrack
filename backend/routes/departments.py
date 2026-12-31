"""
Department Management Routes for CivicTrack (FastAPI)
Allows listing departments and Admin creation of new departments.
"""

from fastapi import APIRouter, Depends, HTTPException, status

from database import execute_query, fetch_all, fetch_one
from schemas import DepartmentCreateRequest
from services.auth_helpers import require_roles

router = APIRouter()


@router.get("")
def get_departments():
    """Returns all departments with total and active complaint counts."""
    sql = """
        SELECT d.id, d.name, d.description, d.created_at,
               COUNT(c.id) as total_complaints,
               SUM(CASE WHEN c.status IN ('Reported', 'Assigned', 'In Progress', 'Reopened') THEN 1 ELSE 0 END) as active_complaints
        FROM departments d
        LEFT JOIN complaints c ON d.id = c.department_id
        GROUP BY d.id, d.name, d.description, d.created_at
        ORDER BY d.name ASC
    """
    departments = fetch_all(sql)
    for d in departments:
        d["total_complaints"] = int(d.get("total_complaints") or 0)
        d["active_complaints"] = int(d.get("active_complaints") or 0)

    return {
        "success": True,
        "count": len(departments),
        "departments": departments,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreateRequest,
    user: dict = Depends(require_roles("admin")),
):
    """Admin endpoint to create a new municipal department."""
    name = payload.name.strip()
    description = payload.description.strip()

    if len(name) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Department name must be at least 3 characters.",
        )

    existing = fetch_one("SELECT id FROM departments WHERE name = %s", (name,))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A department with this name already exists.",
        )

    new_id = execute_query(
        "INSERT INTO departments (name, description, created_at) VALUES (%s, %s, NOW())",
        (name, description),
    )

    return {
        "success": True,
        "message": f"Department '{name}' created successfully.",
        "department": {
            "id": new_id,
            "name": name,
            "description": description,
        },
    }
