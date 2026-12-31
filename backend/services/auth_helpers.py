"""
Authentication and Authorization Helpers for CivicTrack (FastAPI + PyJWT)

Uses:
  - PyJWT (`jwt`) to create and verify signed, expiring Bearer tokens.
  - FastAPI `Depends()` to inject the logged-in user into route functions
    (replaces Flask's `g.current_user` and `@login_required` / `@role_required` decorators).
"""

from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config import Config
from database import fetch_one

# HTTPBearer tells FastAPI to read the "Authorization: Bearer <token>" header
# and also adds the handy "Authorize" button in Swagger UI (/docs).
# auto_error=False lets us return our own clear 401 message (or allow optional auth).
bearer_scheme = HTTPBearer(auto_error=False)


def generate_token(user_id: int, role: str) -> str:
    """Create a signed JWT token containing user_id, role, and expiration time."""
    expire_at = datetime.now(timezone.utc) + timedelta(hours=Config.JWT_EXPIRE_HOURS)
    payload = {
        "user_id": user_id,
        "role": role,
        "exp": expire_at,
    }
    return jwt.encode(payload, Config.SECRET_KEY, algorithm=Config.JWT_ALGORITHM)


def verify_token(token: str):
    """
    Decode and verify a JWT signature and expiration.
    Returns the payload dict if valid, or None if invalid/expired.
    """
    try:
        payload = jwt.decode(
            token,
            Config.SECRET_KEY,
            algorithms=[Config.JWT_ALGORITHM],
        )
        return payload
    except jwt.PyJWTError:
        return None


def _load_active_user_from_token(token: str):
    """Look up the active user in MySQL from a verified JWT token."""
    payload = verify_token(token)
    if not payload:
        return None

    user = fetch_one(
        """SELECT u.id, u.name, u.email, u.role, u.department_id, u.is_active, d.name as department_name
           FROM users u
           LEFT JOIN departments d ON u.department_id = d.id
           WHERE u.id = %s AND u.is_active = TRUE""",
        (payload.get("user_id"),),
    )
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    """
    FastAPI dependency for routes that work for BOTH guests and logged-in users
    (for example, public tracking lookup by tracking ID).
    Returns the user dict if a valid Bearer token was sent, otherwise None.
    """
    if not credentials or credentials.scheme.lower() != "bearer":
        return None
    return _load_active_user_from_token(credentials.credentials)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    """
    FastAPI dependency that REQUIRES a valid logged-in user.

    Usage in a route:
        def my_route(user: dict = Depends(get_current_user)):
            ...

    If the token is missing, invalid, expired, or the account is inactive,
    FastAPI stops before the route runs and returns HTTP 401.
    """
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )

    user = _load_active_user_from_token(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )
    return user


def require_roles(*allowed_roles: str):
    """
    Factory that creates a FastAPI dependency allowing only specific roles.

    Usage in a route:
        def admin_route(user: dict = Depends(require_roles("admin"))):
            ...
    """
    def role_checker(user: dict = Depends(get_current_user)):
        if user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {', '.join(allowed_roles)}. Your role: {user['role']}.",
            )
        return user

    return role_checker
