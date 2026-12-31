"""
Pytest Fixtures for CivicTrack Backend Tests (FastAPI)
Uses FastAPI's TestClient (powered by httpx) and creates JWT headers for each role.
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

# Ensure backend directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from database import fetch_one
from services.auth_helpers import generate_token


@pytest.fixture(scope="session")
def app():
    """Create FastAPI application instance for tests."""
    return create_app()


@pytest.fixture(scope="session")
def client(app):
    """Test HTTP client (FastAPI TestClient replaces Flask's test_client)."""
    return TestClient(app)


@pytest.fixture(scope="session")
def citizen_auth():
    """Returns Bearer JWT header for test citizen Priya Sharma."""
    user = fetch_one("SELECT id, role FROM users WHERE email = 'priya.citizen@example.com'")
    token = generate_token(user["id"], user["role"])
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def roads_officer_auth():
    """Returns Bearer JWT header for test Roads Officer Arun Kumar."""
    user = fetch_one("SELECT id, role FROM users WHERE email = 'roads.officer@civictrack.org'")
    token = generate_token(user["id"], user["role"])
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def water_officer_auth():
    """Returns Bearer JWT header for test Water Officer Vikram Singh."""
    user = fetch_one("SELECT id, role FROM users WHERE email = 'water.officer@civictrack.org'")
    token = generate_token(user["id"], user["role"])
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def supervisor_auth():
    """Returns Bearer JWT header for Civic Supervisor."""
    user = fetch_one("SELECT id, role FROM users WHERE email = 'supervisor@civictrack.org'")
    token = generate_token(user["id"], user["role"])
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def admin_auth():
    """Returns Bearer JWT header for System Administrator."""
    user = fetch_one("SELECT id, role FROM users WHERE email = 'admin@civictrack.org'")
    token = generate_token(user["id"], user["role"])
    return {"Authorization": f"Bearer {token}"}
