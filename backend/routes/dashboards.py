"""
Dashboard Analytics Routes for CivicTrack (FastAPI)
Provides aggregated metrics using clean SQL queries for Citizen, Officer, Supervisor, and Admin portals.
Straightforward SQL COUNT, GROUP BY, and SUM (ready for Recharts on the frontend).
"""

from fastapi import APIRouter, Depends

from database import fetch_all, fetch_one
from services.auth_helpers import require_roles
from services.routing import get_sla_status

router = APIRouter()


@router.get("/citizen")
def citizen_dashboard(user: dict = Depends(require_roles("citizen"))):
    """Citizen dashboard statistics and recent complaints."""
    uid = user["id"]

    stats_sql = """
        SELECT
            COUNT(*) as total_submitted,
            SUM(CASE WHEN status IN ('Reported', 'Assigned') THEN 1 ELSE 0 END) as open_count,
            SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as in_progress_count,
            SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) as resolved_count,
            SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) as verified_count,
            SUM(CASE WHEN status = 'Reopened' THEN 1 ELSE 0 END) as reopened_count
        FROM complaints
        WHERE citizen_id = %s
    """
    stats = fetch_one(stats_sql, (uid,)) or {}

    recent_sql = """
        SELECT c.id, c.tracking_id, c.title, c.category, c.severity, c.status,
               c.location_text, c.deadline, c.created_at, d.name as department_name
        FROM complaints c
        LEFT JOIN departments d ON c.department_id = d.id
        WHERE c.citizen_id = %s
        ORDER BY c.created_at DESC
        LIMIT 5
    """
    recent = fetch_all(recent_sql, (uid,))
    for r in recent:
        r["sla"] = get_sla_status(r.get("deadline"), r.get("status"))

    return {
        "success": True,
        "metrics": {
            "total": int(stats.get("total_submitted") or 0),
            "open": int(stats.get("open_count") or 0),
            "in_progress": int(stats.get("in_progress_count") or 0),
            "resolved": int(stats.get("resolved_count") or 0),
            "verified": int(stats.get("verified_count") or 0),
            "reopened": int(stats.get("reopened_count") or 0),
        },
        "recent_complaints": recent,
    }


@router.get("/officer")
def officer_dashboard(user: dict = Depends(require_roles("officer"))):
    """Officer dashboard metrics for their specific assigned department."""
    dept_id = user["department_id"]

    if not dept_id:
        return {
            "success": True,
            "metrics": {"total": 0, "in_progress": 0, "high_priority": 0, "overdue": 0, "resolved": 0},
            "recent_complaints": [],
        }

    stats_sql = """
        SELECT
            COUNT(*) as total_assigned,
            SUM(CASE WHEN status = 'Assigned' THEN 1 ELSE 0 END) as assigned_pending,
            SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as in_progress_count,
            SUM(CASE WHEN severity = 'High' AND status IN ('Reported', 'Assigned', 'In Progress', 'Reopened') THEN 1 ELSE 0 END) as high_priority_count,
            SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) as resolved_count,
            SUM(CASE WHEN status NOT IN ('Resolved', 'Verified', 'Rejected') AND deadline < NOW() THEN 1 ELSE 0 END) as overdue_count
        FROM complaints
        WHERE department_id = %s
    """
    stats = fetch_one(stats_sql, (dept_id,)) or {}

    recent_sql = """
        SELECT c.id, c.tracking_id, c.title, c.category, c.severity, c.status,
               c.location_text, c.deadline, c.created_at, u.name as citizen_name
        FROM complaints c
        LEFT JOIN users u ON c.citizen_id = u.id
        WHERE c.department_id = %s
        ORDER BY c.created_at DESC
        LIMIT 6
    """
    recent = fetch_all(recent_sql, (dept_id,))
    for r in recent:
        r["sla"] = get_sla_status(r.get("deadline"), r.get("status"))

    return {
        "success": True,
        "department_name": user["department_name"],
        "metrics": {
            "total": int(stats.get("total_assigned") or 0),
            "assigned_pending": int(stats.get("assigned_pending") or 0),
            "in_progress": int(stats.get("in_progress_count") or 0),
            "high_priority": int(stats.get("high_priority_count") or 0),
            "overdue": int(stats.get("overdue_count") or 0),
            "resolved": int(stats.get("resolved_count") or 0),
        },
        "recent_complaints": recent,
    }


@router.get("/supervisor")
def supervisor_dashboard(user: dict = Depends(require_roles("supervisor", "admin"))):
    """Supervisor dashboard: cross-department workloads, duplicates, and overdue tracking."""
    overview_sql = """
        SELECT
            COUNT(*) as total_complaints,
            SUM(CASE WHEN status IN ('Reported', 'Assigned', 'In Progress', 'Reopened') THEN 1 ELSE 0 END) as pending_complaints,
            SUM(CASE WHEN status NOT IN ('Resolved', 'Verified', 'Rejected') AND deadline < NOW() THEN 1 ELSE 0 END) as overdue_complaints,
            SUM(CASE WHEN status IN ('Resolved', 'Verified') THEN 1 ELSE 0 END) as completed_complaints
        FROM complaints
    """
    overview = fetch_one(overview_sql) or {}

    dup_count_row = fetch_one("SELECT COUNT(*) as pending_dups FROM duplicate_reviews WHERE decision = 'pending'")
    pending_dups = int(dup_count_row["pending_dups"]) if dup_count_row else 0

    workload_sql = """
        SELECT d.name as department_name,
               COUNT(c.id) as total_complaints,
               SUM(CASE WHEN c.status IN ('Reported', 'Assigned', 'In Progress', 'Reopened') THEN 1 ELSE 0 END) as active_count,
               SUM(CASE WHEN c.status IN ('Resolved', 'Verified') THEN 1 ELSE 0 END) as resolved_count,
               SUM(CASE WHEN c.status NOT IN ('Resolved', 'Verified', 'Rejected') AND c.deadline < NOW() THEN 1 ELSE 0 END) as overdue_count
        FROM departments d
        LEFT JOIN complaints c ON d.id = c.department_id
        GROUP BY d.id, d.name
        ORDER BY total_complaints DESC
    """
    dept_workload = fetch_all(workload_sql)
    for row in dept_workload:
        row["total_complaints"] = int(row.get("total_complaints") or 0)
        row["active_count"] = int(row.get("active_count") or 0)
        row["resolved_count"] = int(row.get("resolved_count") or 0)
        row["overdue_count"] = int(row.get("overdue_count") or 0)

    category_sql = """
        SELECT category, COUNT(*) as count
        FROM complaints
        GROUP BY category
        ORDER BY count DESC
    """
    category_breakdown = fetch_all(category_sql)
    for row in category_breakdown:
        row["count"] = int(row.get("count") or 0)

    return {
        "success": True,
        "metrics": {
            "total": int(overview.get("total_complaints") or 0),
            "pending": int(overview.get("pending_complaints") or 0),
            "overdue": int(overview.get("overdue_complaints") or 0),
            "completed": int(overview.get("completed_complaints") or 0),
            "pending_duplicates": pending_dups,
        },
        "department_workload": dept_workload,
        "category_breakdown": category_breakdown,
    }


@router.get("/admin")
def admin_dashboard(user: dict = Depends(require_roles("admin"))):
    """Administrator dashboard: system-wide users, resolution rates, and quality ratings."""
    users_stats = fetch_one("""
        SELECT
            COUNT(*) as total_users,
            SUM(CASE WHEN role = 'citizen' THEN 1 ELSE 0 END) as total_citizens,
            SUM(CASE WHEN role = 'officer' THEN 1 ELSE 0 END) as total_officers,
            SUM(CASE WHEN role = 'supervisor' THEN 1 ELSE 0 END) as total_supervisors
        FROM users
    """) or {}

    complaints_stats = fetch_one("""
        SELECT
            COUNT(*) as total_complaints,
            SUM(CASE WHEN status = 'Verified' THEN 1 ELSE 0 END) as verified_count,
            SUM(CASE WHEN is_escalated = TRUE THEN 1 ELSE 0 END) as escalated_count
        FROM complaints
    """) or {}

    dept_count = fetch_one("SELECT COUNT(*) as total_depts FROM departments")
    feedback_stats = fetch_one("SELECT ROUND(AVG(rating), 1) as avg_rating, COUNT(*) as total_reviews FROM feedback")

    status_distribution = fetch_all("""
        SELECT status, COUNT(*) as count
        FROM complaints
        GROUP BY status
    """)
    for row in status_distribution:
        row["count"] = int(row.get("count") or 0)

    return {
        "success": True,
        "metrics": {
            "total_users": int(users_stats.get("total_users") or 0),
            "total_citizens": int(users_stats.get("total_citizens") or 0),
            "total_officers": int(users_stats.get("total_officers") or 0),
            "total_supervisors": int(users_stats.get("total_supervisors") or 0),
            "total_departments": int(dept_count.get("total_depts") or 0) if dept_count else 0,
            "total_complaints": int(complaints_stats.get("total_complaints") or 0),
            "verified_complaints": int(complaints_stats.get("verified_count") or 0),
            "escalated_complaints": int(complaints_stats.get("escalated_count") or 0),
            "avg_citizen_rating": float(feedback_stats.get("avg_rating") or 0.0) if feedback_stats else 0.0,
            "total_feedback_count": int(feedback_stats.get("total_reviews") or 0) if feedback_stats else 0,
        },
        "status_distribution": status_distribution,
    }
