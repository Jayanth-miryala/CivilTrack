"""
Rule-Based Complaint Routing and SLA Deadline Service
No machine learning: Pure deterministic Python dictionary mapping and datetime logic.
"""

import random
import string
from datetime import datetime, timedelta
from database import fetch_one

# Rule-Based Category to Department Mapping
CATEGORY_DEPARTMENT_MAP = {
    "Potholes and road damage": "Roads and Infrastructure",
    "Garbage accumulation": "Sanitation and Waste Management",
    "Water leakage": "Water Supply",
    "Broken streetlights": "Electrical Department",
    "Blocked drains": "Drainage and Sewerage",
    "Other civic problems": "General Administration"
}

# Rule-Based Priority SLA Targets
# High: 24h, Medium: 72h, Low: 7 days
SLA_HOURS = {
    "High": 24,
    "Medium": 72,
    "Low": 168 # 7 days * 24h
}

def get_department_for_category(category):
    """
    Returns the mapped department name for the given civic category.
    Defaults to 'General Administration' if category is unmapped.
    """
    return CATEGORY_DEPARTMENT_MAP.get(category, "General Administration")

def calculate_deadline(severity, from_time=None):
    """
    Calculates the target resolution deadline based on severity SLA rules.
    """
    if from_time is None:
        from_time = datetime.now()
    
    hours = SLA_HOURS.get(severity, 72)
    return from_time + timedelta(hours=hours)

def generate_tracking_id():
    """
    Generates a unique, beginner-friendly complaint tracking code.
    Format: CT-YYYYMMDD-XXXX (e.g. CT-20261019-8921)
    """
    date_str = datetime.now().strftime("%Y%m%d")
    
    # Try up to 10 times to ensure absolute uniqueness in database
    for _ in range(10):
        random_suffix = "".join(random.choices(string.digits, k=4))
        candidate_id = f"CT-{date_str}-{random_suffix}"
        
        existing = fetch_one("SELECT id FROM complaints WHERE tracking_id = %s", (candidate_id,))
        if not existing:
            return candidate_id
            
    # Fallback to 6 alphanumeric if 4 digits collide
    fallback_suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
    return f"CT-{date_str}-{fallback_suffix}"

def get_sla_status(deadline, status):
    """
    Helper to calculate overdue status and human-readable time remaining.
    Closed statuses ('Resolved', 'Verified', 'Rejected') are not considered overdue.
    """
    if not deadline:
        return {"is_overdue": False, "message": "No deadline set"}

    # Convert string to datetime if needed
    if isinstance(deadline, str):
        try:
            deadline = datetime.fromisoformat(deadline)
        except Exception:
            return {"is_overdue": False, "message": "Invalid deadline format"}

    now = datetime.now()
    closed_statuses = {"Resolved", "Verified", "Rejected"}

    if status in closed_statuses:
        return {"is_overdue": False, "message": f"Completed ({status})"}

    if now > deadline:
        diff = now - deadline
        hours_overdue = int(diff.total_seconds() // 3600)
        return {
            "is_overdue": True,
            "message": f"Overdue by {hours_overdue} hr{'s' if hours_overdue != 1 else ''}"
        }
    else:
        diff = deadline - now
        hours_left = int(diff.total_seconds() // 3600)
        if hours_left < 24:
            return {
                "is_overdue": False,
                "message": f"{hours_left} hr{'s' if hours_left != 1 else ''} remaining"
            }
        else:
            days_left = hours_left // 24
            return {
                "is_overdue": False,
                "message": f"{days_left} day{'s' if days_left != 1 else ''} remaining"
            }
