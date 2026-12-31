"""
Pydantic Request and Response Schemas for CivicTrack (FastAPI)

In FastAPI, Pydantic `BaseModel` classes replace manual `request.get_json()` parsing.
When a route expects a `BaseModel`, FastAPI automatically:
  1. Reads the JSON request body.
  2. Checks field types and constraints (returning an error if invalid).
  3. Documents the exact JSON format in the interactive Swagger UI at /docs.
"""

from typing import Optional
from pydantic import BaseModel, Field


# ============================================================
# Health Response (demonstrates FastAPI `response_model`)
# ============================================================
class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    description: str


# ============================================================
# Authentication Schemas
# ============================================================
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


# ============================================================
# Complaint & Duplicate Check Schemas
# ============================================================
class DuplicateCheckRequest(BaseModel):
    category: str = ""
    title: str = ""
    description: str = ""
    location_text: str = ""
    latitude: Optional[float] = None
    longitude: Optional[float] = None


# ============================================================
# Workflow Schemas
# ============================================================
class AssignComplaintRequest(BaseModel):
    department_id: Optional[int] = None
    # Accepts int ID (or 0 to unassign); Optional[int] keeps validation simple
    officer_id: Optional[int] = None
    note: str = ""


class EscalateComplaintRequest(BaseModel):
    note: str = "Complaint escalated due to SLA delay."


class ReopenComplaintRequest(BaseModel):
    reason: str = ""


# ============================================================
# Duplicate Review Schema
# ============================================================
class DuplicateResolveRequest(BaseModel):
    decision: str
    notes: str = ""


# ============================================================
# Feedback Schema
# ============================================================
class FeedbackRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5, description="Citizen rating from 1 to 5 stars")
    comments: str = ""


# ============================================================
# Department Schema
# ============================================================
class DepartmentCreateRequest(BaseModel):
    name: str
    description: str = ""


# ============================================================
# Admin Staff User Schema
# ============================================================
class CreateStaffUserRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "officer"
    department_id: Optional[int] = None
