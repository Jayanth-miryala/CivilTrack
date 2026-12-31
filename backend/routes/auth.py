"""
Authentication Routes for CivicTrack (FastAPI)
Handles Citizen Registration, Login for all roles, and /api/auth/me profile lookup.
Public registration creates Citizen accounts only.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from werkzeug.security import check_password_hash, generate_password_hash

from database import execute_query, fetch_one
from schemas import LoginRequest, RegisterRequest
from services.auth_helpers import generate_token, get_current_user

# APIRouter groups related endpoints (replaces Flask's Blueprint)
router = APIRouter()


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest):
    """
    Public registration endpoint: Creates Citizen accounts ONLY.
    Officers, Supervisors, and Admins must be created by an Administrator.
    """
    name = payload.name.strip()
    email = payload.email.strip().lower()
    password = payload.password

    # Validation (raises HTTPException, which FastAPI turns into a JSON error response)
    if len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name must be at least 2 characters long.",
        )
    if not email or "@" not in email or "." not in email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a valid email address.",
        )
    if len(password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long.",
        )

    # Check for existing user with this email
    existing_user = fetch_one("SELECT id FROM users WHERE email = %s", (email,))
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    # Hash password securely (never store plain-text passwords)
    hashed_password = generate_password_hash(password)

    # Insert new Citizen
    user_id = execute_query(
        """INSERT INTO users (name, email, password_hash, role, department_id, is_active)
           VALUES (%s, %s, %s, 'citizen', NULL, TRUE)""",
        (name, email, hashed_password),
    )

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create user account. Try again.",
        )

    # Generate JWT token for immediate login
    token = generate_token(user_id, "citizen")

    return {
        "success": True,
        "message": "Account registered successfully as Citizen.",
        "token": token,
        "user": {
            "id": user_id,
            "name": name,
            "email": email,
            "role": "citizen",
            "department_id": None,
            "department_name": None,
        },
    }


@router.post("/login")
def login(payload: LoginRequest):
    """
    Login endpoint for Citizens, Officers, Supervisors, and Admins.
    Validates credentials against password_hash.
    """
    email = payload.email.strip().lower()
    password = payload.password

    if not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide both email and password.",
        )

    # Query user from MySQL
    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.password_hash, u.role, u.department_id,
                  u.is_active, d.name as department_name
           FROM users u
           LEFT JOIN departments d ON u.department_id = d.id
           WHERE u.email = %s""",
        (email,),
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Please contact an administrator.",
        )

    # Check password hash
    if not check_password_hash(user["password_hash"], password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = generate_token(user["id"], user["role"])

    return {
        "success": True,
        "message": f"Welcome back, {user['name']}!",
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "department_id": user["department_id"],
            "department_name": user["department_name"],
        },
    }


@router.get("/me")
def get_current_profile(user: dict = Depends(get_current_user)):
    """
    Returns the authenticated user's profile and active session info.
    `Depends(get_current_user)` replaces Flask's `@login_required` + `g.current_user`.
    """
    return {
        "success": True,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "department_id": user["department_id"],
            "department_name": user["department_name"],
        },
    }
