"""
Automated Pytest Suite for CivicTrack Backend (FastAPI + TestClient)
Covers Authentication, RBAC, Department Routing, Status Transitions,
Duplicate Detection, SLA Deadlines, Feedback, and Dashboards.
"""

import uuid
from datetime import datetime
from database import execute_query
from services.routing import get_department_for_category, calculate_deadline, SLA_HOURS
from services.duplicate_detector import find_potential_duplicates


def test_auth_login_successful(client):
    """Test successful login with demo credentials."""
    response = client.post("/api/auth/login", json={
        "email": "priya.citizen@example.com",
        "password": "Citizen@123",
    })
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "token" in data
    assert data["user"]["role"] == "citizen"


def test_auth_login_invalid_password(client):
    """Test login failure on incorrect password."""
    response = client.post("/api/auth/login", json={
        "email": "priya.citizen@example.com",
        "password": "WrongPassword!999",
    })
    assert response.status_code == 401
    data = response.json()
    assert data["success"] is False
    assert "Invalid email or password" in data["error"]


def test_citizen_registration(client):
    """Test new citizen registration."""
    unique_email = f"test_{uuid.uuid4().hex[:8]}@example.com"
    response = client.post("/api/auth/register", json={
        "name": "Ananya Sen",
        "email": unique_email,
        "password": "Password@123",
    })
    assert response.status_code == 201
    data = response.json()
    assert data["success"] is True
    assert data["user"]["role"] == "citizen"


def test_department_routing_logic():
    """Verify rule-based mapping dictionary correctly assigns departments."""
    assert get_department_for_category("Potholes and road damage") == "Roads and Infrastructure"
    assert get_department_for_category("Garbage accumulation") == "Sanitation and Waste Management"
    assert get_department_for_category("Water leakage") == "Water Supply"
    assert get_department_for_category("Broken streetlights") == "Electrical Department"
    assert get_department_for_category("Blocked drains") == "Drainage and Sewerage"
    assert get_department_for_category("Other civic problems") == "General Administration"


def test_sla_deadline_calculation():
    """Verify SLA hours: High=24h, Medium=72h, Low=7days (168h)."""
    assert SLA_HOURS["High"] == 24
    assert SLA_HOURS["Medium"] == 72
    assert SLA_HOURS["Low"] == 168

    now = datetime(2026, 10, 19, 12, 0, 0)
    high_deadline = calculate_deadline("High", from_time=now)
    assert (high_deadline - now).total_seconds() == 24 * 3600


def test_citizen_submit_complaint_and_tracking_id(client, citizen_auth):
    """Test complaint creation (Form data), auto-assignment to Roads dept, and CT- tracking ID format."""
    response = client.post(
        "/api/complaints",
        data={
            "title": "Severe road crater near Gachibowli flyover",
            "description": "Deep asphalt crater causing traffic jams and danger to two-wheelers.",
            "category": "Potholes and road damage",
            "severity": "High",
            "location_text": "Outer Ring Road flyover descent, Gachibowli, Hyderabad",
            "latitude": "17.4401",
            "longitude": "78.3489",
        },
        headers=citizen_auth,
    )

    assert response.status_code == 201
    data = response.json()
    assert data["success"] is True
    assert data["department"] == "Roads and Infrastructure"
    assert data["tracking_id"].startswith("CT-")

    # Verify tracking lookup
    track_resp = client.get(f"/api/complaints/{data['tracking_id']}")
    assert track_resp.status_code == 200
    comp = track_resp.json()["complaint"]
    assert comp["title"] == "Severe road crater near Gachibowli flyover"
    assert len(comp["history"]) >= 1


def test_officer_department_isolation(client, water_officer_auth):
    """Verify Water Officer cannot modify a Roads Department complaint."""
    # CT-20261019-1001 (id=1) is a Roads Department complaint
    response = client.patch(
        "/api/complaints/1/status",
        data={
            "status": "In Progress",
            "note": "Attempting illegal cross-department update",
        },
        headers=water_officer_auth,
    )

    assert response.status_code == 403
    assert "You can only update complaints within your assigned department" in response.json()["error"]


def test_valid_and_invalid_status_workflow(client, citizen_auth, roads_officer_auth):
    """Test valid transition (Assigned -> In Progress -> Resolved) and invalid transition (Assigned -> Verified)."""
    # 1. Create a fresh test complaint assigned to Roads
    comp_res = client.post(
        "/api/complaints",
        data={
            "title": "Fresh workflow test complaint",
            "description": "Testing status transitions lifecycle from Assigned to Resolved.",
            "category": "Potholes and road damage",
            "severity": "Medium",
            "location_text": "Jubilee Hills Road No. 36, Hyderabad",
        },
        headers=citizen_auth,
    )
    assert comp_res.status_code == 201
    cid = comp_res.json()["complaint_id"]

    # 2. Invalid transition directly to Verified by Officer (officers cannot verify)
    invalid_resp = client.patch(
        f"/api/complaints/{cid}/status",
        data={
            "status": "Verified",
            "note": "Premature verification attempt",
        },
        headers=roads_officer_auth,
    )
    assert invalid_resp.status_code in (400, 403)

    # 3. Valid transition: Assigned -> In Progress
    valid_resp = client.patch(
        f"/api/complaints/{cid}/status",
        data={
            "status": "In Progress",
            "note": "Work order issued to road patching crew.",
        },
        headers=roads_officer_auth,
    )
    assert valid_resp.status_code == 200
    assert valid_resp.json()["status"] == "In Progress"

    # 4. Valid transition: In Progress -> Resolved
    resolved_resp = client.patch(
        f"/api/complaints/{cid}/status",
        data={
            "status": "Resolved",
            "note": "Patchwork completed and road opened for traffic.",
        },
        headers=roads_officer_auth,
    )
    assert resolved_resp.status_code == 200
    assert resolved_resp.json()["status"] == "Resolved"


def test_supervisor_escalation(client, supervisor_auth):
    """Test supervisor escalating an overdue complaint."""
    response = client.post(
        "/api/complaints/3/escalate",
        json={"note": "Escalated for immediate pipeline valve replacement"},
        headers=supervisor_auth,
    )

    assert response.status_code == 200
    assert response.json()["success"] is True


def test_rule_based_duplicate_detection(client, citizen_auth):
    """Test duplicate detection warns on matching category, location, and keywords within 30 days."""
    # Create a fresh complaint dated today so the test stays valid regardless of the calendar date.
    unique_marker = uuid.uuid4().hex[:6]
    create_resp = client.post(
        "/api/complaints",
        data={
            "title": f"Deep pothole near Metro Gate {unique_marker}",
            "description": f"Large pothole outside Metro Gate {unique_marker} causing accidents for commuters.",
            "category": "Potholes and road damage",
            "severity": "High",
            "location_text": f"Metro Station Gate {unique_marker}, Ameerpet, Hyderabad",
            "latitude": "17.4375",
            "longitude": "78.4483",
        },
        headers=citizen_auth,
    )
    assert create_resp.status_code == 201
    created_id = create_resp.json()["complaint_id"]
    created_tracking_id = create_resp.json()["tracking_id"]

    try:
        matches = find_potential_duplicates(
            category="Potholes and road damage",
            title=f"Deep pothole near Metro Gate {unique_marker}",
            description=f"Pothole in front of Metro Gate {unique_marker} causing accidents",
            location_text=f"Metro Station Gate {unique_marker}, Ameerpet, Hyderabad",
            latitude=17.4375,
            longitude=78.4483,
        )
        assert len(matches) >= 1
        matching_ids = [m["complaint"]["tracking_id"] for m in matches]
        assert created_tracking_id in matching_ids
        top_match = next(m for m in matches if m["complaint"]["tracking_id"] == created_tracking_id)
        assert top_match["similarity_score"] >= 0.60
    finally:
        # Clean up only the complaint created by this test (cascades to its history/duplicate_reviews).
        execute_query("DELETE FROM complaints WHERE id = %s", (created_id,))


def test_feedback_submission(client, citizen_auth):
    """Test feedback submission for resolved/verified complaint."""
    response = client.post(
        "/api/complaints/5/feedback",
        json={
            "rating": 5,
            "comments": "Excellent job resolving the stormwater drainage.",
        },
        headers=citizen_auth,
    )

    assert response.status_code in (200, 201)
    assert response.json()["success"] is True


def test_dashboards_endpoints(client, citizen_auth, supervisor_auth):
    """Test citizen and supervisor dashboard data retrieval."""
    c_resp = client.get("/api/dashboard/citizen", headers=citizen_auth)
    assert c_resp.status_code == 200
    c_data = c_resp.json()
    assert "metrics" in c_data
    assert "total" in c_data["metrics"]

    s_resp = client.get("/api/dashboard/supervisor", headers=supervisor_auth)
    assert s_resp.status_code == 200
    s_data = s_resp.json()
    assert "department_workload" in s_data
    assert len(s_data["department_workload"]) >= 1
