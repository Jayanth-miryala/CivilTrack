"""
CivicTrack Database Seeding Script
Populates standard departments, demo accounts for all 4 roles, and sample complaints.
Safe to re-run: Skips existing records and never drops user data.
"""

import sys
import os
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash

# Ensure backend directory is in python path
sys.path.append(os.path.dirname(__file__))

from database import init_db, execute_query, fetch_one, fetch_all

DEPARTMENTS = [
    {
        "name": "Roads and Infrastructure",
        "description": "Maintenance of roads, flyovers, footpaths, potholes, and civic infrastructure."
    },
    {
        "name": "Sanitation and Waste Management",
        "description": "Garbage disposal, street sweeping, dustbin maintenance, and waste clearance."
    },
    {
        "name": "Water Supply",
        "description": "Pipeline repairs, drinking water quality, leakages, and water valve control."
    },
    {
        "name": "Electrical Department",
        "description": "Streetlights maintenance, high-voltage wire safety, and public illumination."
    },
    {
        "name": "Drainage and Sewerage",
        "description": "Stormwater drains, unclogging sewage lines, and flood prevention."
    },
    {
        "name": "General Administration",
        "description": "Public property, parks, encroachments, and miscellaneous civic concerns."
    }
]

def seed_departments():
    print("-> Seeding departments...")
    dept_map = {}
    for d in DEPARTMENTS:
        existing = fetch_one("SELECT id, name FROM departments WHERE name = %s", (d["name"],))
        if existing:
            dept_map[d["name"]] = existing["id"]
        else:
            new_id = execute_query(
                "INSERT INTO departments (name, description) VALUES (%s, %s)",
                (d["name"], d["description"])
            )
            dept_map[d["name"]] = new_id
            print(f"   [Created] Department: {d['name']} (ID: {new_id})")
    return dept_map

def seed_users(dept_map):
    print("-> Seeding demo users...")
    users = [
        # 1. Administrator
        {
            "name": "System Administrator",
            "email": "admin@civictrack.org",
            "password": "Admin@123",
            "role": "admin",
            "department_id": None
        },
        # 2. Supervisor
        {
            "name": "Civic Supervisor",
            "email": "supervisor@civictrack.org",
            "password": "Supervisor@123",
            "role": "supervisor",
            "department_id": None
        },
        # 3. Department Officers
        {
            "name": "Arun Kumar (Roads Officer)",
            "email": "roads.officer@civictrack.org",
            "password": "Officer@123",
            "role": "officer",
            "department_id": dept_map.get("Roads and Infrastructure")
        },
        {
            "name": "Sunita Rao (Sanitation Officer)",
            "email": "sanitation.officer@civictrack.org",
            "password": "Officer@123",
            "role": "officer",
            "department_id": dept_map.get("Sanitation and Waste Management")
        },
        {
            "name": "Vikram Singh (Water Officer)",
            "email": "water.officer@civictrack.org",
            "password": "Officer@123",
            "role": "officer",
            "department_id": dept_map.get("Water Supply")
        },
        {
            "name": "Deepak Patel (Electrical Officer)",
            "email": "electrical.officer@civictrack.org",
            "password": "Officer@123",
            "role": "officer",
            "department_id": dept_map.get("Electrical Department")
        },
        {
            "name": "Manoj Tiwari (Drainage Officer)",
            "email": "drainage.officer@civictrack.org",
            "password": "Officer@123",
            "role": "officer",
            "department_id": dept_map.get("Drainage and Sewerage")
        },
        {
            "name": "Meera Joshi (Admin Officer)",
            "email": "admin.officer@civictrack.org",
            "password": "Officer@123",
            "role": "officer",
            "department_id": dept_map.get("General Administration")
        },
        # 4. Citizens
        {
            "name": "Priya Sharma",
            "email": "priya.citizen@example.com",
            "password": "Citizen@123",
            "role": "citizen",
            "department_id": None
        },
        {
            "name": "Rahul Verma",
            "email": "rahul.citizen@example.com",
            "password": "Citizen@123",
            "role": "citizen",
            "department_id": None
        }
    ]

    user_map = {}
    for u in users:
        existing = fetch_one("SELECT id, email, role FROM users WHERE email = %s", (u["email"],))
        if existing:
            user_map[u["email"]] = existing["id"]
        else:
            pw_hash = generate_password_hash(u["password"])
            new_id = execute_query(
                """INSERT INTO users (name, email, password_hash, role, department_id, is_active)
                   VALUES (%s, %s, %s, %s, %s, TRUE)""",
                (u["name"], u["email"], pw_hash, u["role"], u["department_id"])
            )
            user_map[u["email"]] = new_id
            print(f"   [Created] User ({u['role']}): {u['name']} <{u['email']}>")
    return user_map

def seed_complaints(dept_map, user_map):
    print("-> Seeding sample complaints...")
    now = datetime.now()

    priya_id = user_map.get("priya.citizen@example.com")
    rahul_id = user_map.get("rahul.citizen@example.com")
    roads_officer_id = user_map.get("roads.officer@civictrack.org")
    sanitation_officer_id = user_map.get("sanitation.officer@civictrack.org")
    supervisor_id = user_map.get("supervisor@civictrack.org")

    sample_complaints = [
        # 1. Pothole - Assigned
        {
            "tracking_id": "CT-20261019-1001",
            "citizen_id": priya_id,
            "title": "Severe pothole on 4th Main Crossroad",
            "description": "Deep pothole causing traffic obstruction and bike accidents near Metro Station Gate 2.",
            "category": "Potholes and road damage",
            "severity": "High",
            "status": "Assigned",
            "department_id": dept_map["Roads and Infrastructure"],
            "location_text": "Road No. 1, Ameerpet, near Metro Gate 2, Hyderabad",
            "latitude": 17.4375,
            "longitude": 78.4483,
            "assigned_officer_id": roads_officer_id,
            "deadline": now + timedelta(hours=20),
            "is_escalated": False,
            "created_at": now - timedelta(hours=4),
            "history": [
                ("Reported", "Complaint submitted by citizen Priya Sharma", priya_id, now - timedelta(hours=4)),
                ("Assigned", "Auto-routed to Roads and Infrastructure department", priya_id, now - timedelta(hours=4))
            ]
        },
        # 2. Garbage - In Progress
        {
            "tracking_id": "CT-20261019-1002",
            "citizen_id": rahul_id,
            "title": "Garbage dump overflowing outside Community Park",
            "description": "Municipal dustbin hasn't been cleared for 4 days. Foul smell and stray animal menace.",
            "category": "Garbage accumulation",
            "severity": "Medium",
            "status": "In Progress",
            "department_id": dept_map["Sanitation and Waste Management"],
            "location_text": "Phase 3 Park Entrance, Kukatpally (KPHB), Hyderabad",
            "latitude": 17.4948,
            "longitude": 78.3996,
            "assigned_officer_id": sanitation_officer_id,
            "deadline": now + timedelta(hours=48),
            "is_escalated": False,
            "created_at": now - timedelta(hours=24),
            "history": [
                ("Reported", "Complaint submitted by citizen Rahul Verma", rahul_id, now - timedelta(hours=24)),
                ("Assigned", "Assigned to Sanitation Officer Sunita Rao", rahul_id, now - timedelta(hours=23)),
                ("In Progress", "Dispatched cleaning truck and sanitary inspection crew.", sanitation_officer_id, now - timedelta(hours=5))
            ]
        },
        # 3. Water Leakage - Overdue & Escalated
        {
            "tracking_id": "CT-20261019-1003",
            "citizen_id": priya_id,
            "title": "Main waterline fracture flooding the residential road",
            "description": "Fresh drinking water is gushing out on the street continuously for 2 days.",
            "category": "Water leakage",
            "severity": "High",
            "status": "In Progress",
            "department_id": dept_map["Water Supply"],
            "location_text": "Road No. 12, Banjara Hills, Hyderabad",
            "latitude": 17.4126,
            "longitude": 78.4482,
            "assigned_officer_id": user_map.get("water.officer@civictrack.org"),
            "deadline": now - timedelta(hours=10), # Past deadline = Overdue!
            "is_escalated": True,
            "created_at": now - timedelta(hours=34),
            "history": [
                ("Reported", "Complaint registered", priya_id, now - timedelta(hours=34)),
                ("Assigned", "Routed to Water Supply", priya_id, now - timedelta(hours=34)),
                ("In Progress", "Excavation team requested", user_map.get("water.officer@civictrack.org"), now - timedelta(hours=20)),
                ("In Progress", "Escalated: Exceeded 24h high-priority SLA deadline", supervisor_id, now - timedelta(hours=6))
            ]
        },
        # 4. Streetlight - Resolved
        {
            "tracking_id": "CT-20261019-1004",
            "citizen_id": rahul_id,
            "title": "Dark street due to 3 continuous non-working streetlights",
            "description": "Streetlights #14, #15, #16 have blown bulbs. Pedestrians feel unsafe at night.",
            "category": "Broken streetlights",
            "severity": "Low",
            "status": "Resolved",
            "department_id": dept_map["Electrical Department"],
            "location_text": "Hitech City Main Road, Madhapur, near Post Office, Hyderabad",
            "latitude": 17.4483,
            "longitude": 78.3915,
            "assigned_officer_id": user_map.get("electrical.officer@civictrack.org"),
            "deadline": now + timedelta(days=5),
            "is_escalated": False,
            "resolved_at": now - timedelta(hours=3),
            "created_at": now - timedelta(days=2),
            "history": [
                ("Reported", "Complaint filed", rahul_id, now - timedelta(days=2)),
                ("Assigned", "Assigned to Electrical Department", rahul_id, now - timedelta(days=2)),
                ("In Progress", "Technician dispatched to replace LED fixtures", user_map.get("electrical.officer@civictrack.org"), now - timedelta(hours=12)),
                ("Resolved", "Installed 3 new 70W LED street fixtures and tested illumination.", user_map.get("electrical.officer@civictrack.org"), now - timedelta(hours=3))
            ]
        },
        # 5. Blocked Drain - Verified with Feedback
        {
            "tracking_id": "CT-20261019-1005",
            "citizen_id": priya_id,
            "title": "Severe drain blockage overflowing onto sidewalk",
            "description": "Storm drain clogged with plastic debris, water backing up into road.",
            "category": "Blocked drains",
            "severity": "Medium",
            "status": "Verified",
            "department_id": dept_map["Drainage and Sewerage"],
            "location_text": "SP Road, Begumpet, opposite Metro Pillar 142, Hyderabad",
            "latitude": 17.4435,
            "longitude": 78.4673,
            "assigned_officer_id": user_map.get("drainage.officer@civictrack.org"),
            "deadline": now - timedelta(days=1),
            "is_escalated": False,
            "resolved_at": now - timedelta(days=1),
            "created_at": now - timedelta(days=4),
            "history": [
                ("Reported", "Complaint reported", priya_id, now - timedelta(days=4)),
                ("Assigned", "Assigned to Drainage and Sewerage", priya_id, now - timedelta(days=4)),
                ("In Progress", "Suction tanker deployed to clear blockage", user_map.get("drainage.officer@civictrack.org"), now - timedelta(days=2)),
                ("Resolved", "Drain completely unclogged and desilted", user_map.get("drainage.officer@civictrack.org"), now - timedelta(days=1)),
                ("Verified", "Supervisor verified completion and closed complaint", supervisor_id, now - timedelta(hours=18))
            ],
            "feedback": {
                "rating": 5,
                "comments": "Very fast response! The sidewalk is clean and dry now. Thank you CivicTrack team."
            }
        },
        # 6. Potential Duplicate - Similar to #1 (Pothole near Metro)
        {
            "tracking_id": "CT-20261019-1006",
            "citizen_id": rahul_id,
            "title": "Huge pothole outside Ameerpet Metro Gate 2",
            "description": "Deep road crater right in front of Metro Gate 2, Ameerpet, dangerous for two-wheelers.",
            "category": "Potholes and road damage",
            "severity": "High",
            "status": "Reported",
            "department_id": dept_map["Roads and Infrastructure"],
            "location_text": "Ameerpet Metro Station Gate 2 Road, Hyderabad",
            "latitude": 17.4376,
            "longitude": 78.4484,
            "assigned_officer_id": None,
            "deadline": now + timedelta(hours=22),
            "is_escalated": False,
            "created_at": now - timedelta(hours=1),
            "history": [
                ("Reported", "Complaint submitted by citizen Rahul Verma", rahul_id, now - timedelta(hours=1)),
                ("Assigned", "Auto-routed to Roads and Infrastructure", rahul_id, now - timedelta(hours=1))
            ]
        }
    ]

    complaint_map = {}
    for c in sample_complaints:
        existing = fetch_one("SELECT id FROM complaints WHERE tracking_id = %s", (c["tracking_id"],))
        if existing:
            complaint_map[c["tracking_id"]] = existing["id"]
        else:
            cid = execute_query(
                """INSERT INTO complaints 
                   (tracking_id, citizen_id, title, description, category, severity, status, 
                    department_id, location_text, latitude, longitude, assigned_officer_id, 
                    deadline, is_escalated, created_at, resolved_at)
                   VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)""",
                (
                    c["tracking_id"], c["citizen_id"], c["title"], c["description"],
                    c["category"], c["severity"], c["status"], c["department_id"],
                    c["location_text"], c["latitude"], c["longitude"], c["assigned_officer_id"],
                    c["deadline"], c["is_escalated"], c["created_at"], c.get("resolved_at")
                )
            )
            complaint_map[c["tracking_id"]] = cid
            print(f"   [Created] Complaint: {c['tracking_id']} - {c['title'][:40]}... (Status: {c['status']})")

            # Seed status history
            for hist in c.get("history", []):
                new_st, note, changer, t_stamp = hist
                changer_id = changer or supervisor_id or priya_id
                execute_query(
                    """INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at)
                       VALUES (%s, %s, NULL, %s, %s, %s)""",
                    (cid, changer_id, new_st, note, t_stamp)
                )

            # Seed feedback if present
            if "feedback" in c and c["feedback"]:
                execute_query(
                    """INSERT INTO feedback (complaint_id, citizen_id, rating, comments, created_at)
                       VALUES (%s, %s, %s, %s, %s)""",
                    (cid, c["citizen_id"], c["feedback"]["rating"], c["feedback"]["comments"], c.get("resolved_at") or now)
                )

    # Seed Duplicate Review pair between CT-20261019-1006 and CT-20261019-1001
    c1_id = complaint_map.get("CT-20261019-1006")
    c2_id = complaint_map.get("CT-20261019-1001")
    if c1_id and c2_id:
        existing_dup = fetch_one("SELECT id FROM duplicate_reviews WHERE complaint_id = %s AND possible_duplicate_id = %s", (c1_id, c2_id))
        if not existing_dup:
            execute_query(
                """INSERT INTO duplicate_reviews (complaint_id, possible_duplicate_id, similarity_score, decision, notes)
                   VALUES (%s, %s, 0.85, 'pending', 'Detected matching location near Ameerpet Metro Gate 2 and similar title keywords.')""",
                (c1_id, c2_id)
            )
            print("   [Created] Duplicate Review link between CT-20261019-1006 and CT-20261019-1001")

def run_seed():
    print("========================================")
    print("  CivicTrack Database Seeding Started   ")
    print("========================================")
    init_db()
    dept_map = seed_departments()
    user_map = seed_users(dept_map)
    seed_complaints(dept_map, user_map)
    print("========================================")
    print("  CivicTrack Seeding Completed!         ")
    print("========================================")

if __name__ == "__main__":
    run_seed()
