# CivicTrack — Educational Learning & Viva Guide

This guide is designed for **B.Tech Computer Science students** studying web development, REST APIs, databases, and software engineering. It explains the project module-by-module so you can understand the architecture, explain it during a project evaluation or viva, and customize it easily.

---

## Table of Contents
1. [Full-Stack Architecture & Request Lifecycle](#1-full-stack-architecture--request-lifecycle)
2. [Module 1: Authentication & Role-Based Access Control (RBAC)](#module-1-authentication--role-based-access-control-rbac)
3. [Module 2: Database Layer & Parameterized Queries](#module-2-database-layer--parameterized-queries)
4. [Module 3: Rule-Based Department Routing & SLA Deadlines](#module-3-rule-based-department-routing--sla-deadlines)
5. [Module 4: Rule-Based Duplicate Complaint Detection](#module-4-rule-based-duplicate-complaint-detection)
6. [Module 5: Workflow State Machine & Audit History](#module-5-workflow-state-machine--audit-history)
7. [Module 6: File & Photo Upload Security](#module-6-file--photo-upload-security)
8. [Module 7: Interactive Leaflet Maps & Geolocation](#module-7-interactive-leaflet-maps--geolocation)
9. [Module 8: Dashboards & Aggregate SQL Analytics](#module-8-dashboards--aggregate-sql-analytics)
10. [Top 10 Viva & Interview Questions with Model Answers](#top-10-viva--interview-questions-with-model-answers)

---

## 1. Full-Stack Architecture & Request Lifecycle

```text
[ Citizen / Officer Browser ]
        │
   (React / Vite)
   1. User action (e.g. submit complaint or change status)
   2. Axios client intercepts request, attaches Bearer token
        │  HTTP REST Request (JSON or multipart/form-data)
        ▼
   [ Flask Backend (Port 5000) ]
   3. CORS middleware validates origin
   4. @login_required & @role_required verify Bearer token
   5. Route handler validates input parameters
   6. Business rules executed (category routing / SLA / duplicate check)
        │  Parameterized SQL Query
        ▼
   [ MySQL 8.0 Database ]
   7. Database executes query (INSERT / SELECT / UPDATE)
   8. Foreign key constraints and indexes maintain integrity
        │  Result set rows (dict)
        ▼
   [ Flask Route Handler ]
   9. Response formatted as JSON: {"success": true, "data": ...}
        │  HTTP 200 / 201 Response
        ▼
   [ React Frontend ]
   10. Component state (useState) updated; UI re-renders reactively.
```

---

## Module 1: Authentication & Role-Based Access Control (RBAC)

### What Problem It Solves
Ensures that citizens can only access their own complaints, department officers are restricted to their assigned department, supervisors have cross-department oversight, and only administrators can provision staff accounts or manage departments.

### Files
- `backend/services/auth_helpers.py` (Token serializer, `@login_required`, `@role_required`)
- `backend/routes/auth.py` (Registration, login, `/api/auth/me`)
- `frontend/src/context/AuthContext.jsx` (Session persistence, user state)
- `frontend/src/components/ProtectedRoute.jsx` (Client-side route guard)

### Key Programming Concepts
- **Cryptographic Hashing**: Using `werkzeug.security.generate_password_hash` with salted SHA-256/scrypt so plaintext passwords are never stored.
- **Python Decorators & Closures**: `@wraps(f)` to wrap Flask route functions with role checks.
- **Stateless Tokens**: Using Flask's built-in `itsdangerous.URLSafeTimedSerializer` to sign a user payload `{"user_id": X, "role": Y}` with a cryptographic secret key and 7-day expiration.
- **React Context API**: Distributes authenticated user session globally across components without prop drilling.

### End-to-End Data Flow
1. Citizen fills email and password on `LoginPage.jsx`.
2. `authAPI.login()` sends a `POST /api/auth/login`.
3. Flask fetches user row from MySQL and verifies hash using `check_password_hash()`.
4. Flask generates a signed token and returns `{ success: true, token: "...", user: {...} }`.
5. `AuthContext.jsx` stores token in `localStorage` and sets React state.
6. Subsequent requests automatically attach `Authorization: Bearer <token>` via Axios interceptor.

### How to Test Manually
1. Open Incognito window.
2. Go to `/citizen/dashboard` directly without logging in. You will be redirected to `/login`.
3. Log in as Citizen (`priya.citizen@example.com`). Try accessing `/admin/dashboard`. You will be blocked with an authorization check.

### Common Errors & Fixes
- **Error: 401 Unauthorized**: Token expired or secret key changed. Log out and log back in.
- **Error: 403 Forbidden**: Logged-in user role does not match the endpoint's `@role_required` decorator.

---

## Module 2: Database Layer & Parameterized Queries

### What Problem It Solves
Prevents SQL injection vulnerabilities and provides a centralized, reusable database helper that returns query results as clean Python dictionaries.

### Files
- `backend/database.py` (`get_connection`, `execute_query`, `fetch_one`, `fetch_all`, `init_db`)
- `backend/schema.sql` (Table definitions, foreign keys, indexes)
- `backend/seed.py` (Demo accounts & sample data)

### Key Programming Concepts
- **Parameterized Queries**: Never formatting strings into SQL (e.g., `WHERE email = %s` with parameters passed as a tuple). This neutralizes SQL injection attacks.
- **Connection Management**: Using `try...finally` blocks to ensure MySQL cursors and connections are properly closed, preventing connection leaks.
- **Idempotency**: Using `CREATE TABLE IF NOT EXISTS` and checking if a user or department exists before inserting in `seed.py`.

### Code Example from `backend/database.py`:
```python
def fetch_one(query, params=None):
    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, params or ())
        return cursor.fetchone()
    finally:
        cursor.close()
        conn.close()
```

---

## Module 3: Rule-Based Department Routing & SLA Deadlines

### What Problem It Solves
Eliminates manual triage delays by instantly routing complaints to the responsible municipal department and establishing a clear resolution deadline based on severity.

### Files
- `backend/services/routing.py` (`get_department_for_category`, `calculate_deadline`, `get_sla_status`)
- `backend/routes/complaints.py` (Integrates routing into `POST /api/complaints`)

### Key Programming Concepts
- **Python Dictionaries as Hash Maps**: $O(1)$ constant-time lookup for category-to-department routing.
- **`datetime` & `timedelta` Arithmetic**: Adding time intervals (24 hours, 72 hours, 168 hours) to the complaint submission timestamp.
- **Dynamic Overdue Calculation**: Evaluated on-the-fly when data is requested:
  ```python
  if now > deadline and status not in ('Resolved', 'Verified', 'Rejected'):
      hours_overdue = int((now - deadline).total_seconds() // 3600)
  ```

---

## Module 4: Rule-Based Duplicate Complaint Detection

### What Problem It Solves
Citizens often report the same civic problem multiple times (e.g. multiple commuters reporting the same pothole near a metro station). This module warns citizens before submitting and equips supervisors to review duplicates side-by-side.

### Files
- `backend/services/duplicate_detector.py`
- `backend/routes/duplicates.py`
- `frontend/src/pages/DuplicateReviewPage.jsx`

### Key Programming Concepts
- **Haversine Formula**: Computes spherical distance in meters between two latitude/longitude points:
  $$\Delta\sigma = 2 \arcsin\left(\sqrt{\sin^2(\Delta\phi/2) + \cos(\phi_1)\cos(\phi_2)\sin^2(\Delta\lambda/2)}\right)$$
  $$d = R \cdot \Delta\sigma$$
- **`difflib.SequenceMatcher`**: Standard library Ratcliff/Obershelp algorithm to compute similarity ratio between two strings:
  ```python
  ratio = SequenceMatcher(None, title1.lower(), title2.lower()).ratio()
  ```
- **Stop-word Removal & Keyword Overlap**: Sets intersection to calculate word overlap while filtering out common grammatical articles ("the", "in", "near").

---

## Module 5: Workflow State Machine & Audit History

### What Problem It Solves
Enforces business rules on complaint status progression and guarantees complete accountability by recording who changed what, when, and why.

### Valid Transitions
```text
[ Reported ] ──> [ Assigned ] ──> [ In Progress ] ──> [ Resolved ] ──> [ Verified ]
      │               │                  │                   │
      ▼               ▼                  ▼                   ▼
  [ Rejected ]    [ Rejected ]       [ Rejected ]       [ Reopened ]
```

### Files
- `backend/routes/workflow.py` (`/api/complaints/<id>/status`, `/assign`, `/escalate`, `/reopen`)
- `frontend/src/pages/ComplaintDetailPage.jsx` (Displays timeline & feedback)
- `frontend/src/pages/OfficerComplaintPage.jsx` (Officer status updates)

### Key Programming Concepts
- **State Machine Validation**: Validates the proposed status against a dictionary of permitted next states:
  ```python
  allowed_next = VALID_TRANSITIONS.get(current_status, [])
  if new_status not in allowed_next:
      return jsonify({"error": "Invalid transition"}), 400
  ```
- **Audit Trail Insertion**: Every status update inserts a row in `complaint_history`:
  `INSERT INTO complaint_history (complaint_id, changed_by, old_status, new_status, note, created_at) ...`

---

## Module 6: File & Photo Upload Security

### What Problem It Solves
Allows citizens and officers to attach photos while preventing file execution attacks, directory traversal, or file name collisions.

### Files
- `backend/config.py` (Upload path, 5MB limit, allowed extensions)
- `backend/routes/complaints.py` (Safe file saving)

### Key Programming Concepts
- **Extension Whitelisting**: Checks file extension against `{'png', 'jpg', 'jpeg', 'webp'}`.
- **UUID & Timestamp Hashing**: Never trusts the client's uploaded filename (`unique_name = f"complaint_{uuid.uuid4().hex[:12]}_{timestamp}.{ext}"`).
- **Safe Serving**: Using Flask's `send_from_directory` to prevent directory traversal (`../../`).

---

## Module 7: Interactive Leaflet Maps & Geolocation

### What Problem It Solves
Allows citizens to pinpoint issue locations on a visual map, and allows supervisors to see complaints clustered across the city.

### Files
- `frontend/src/components/LocationPicker.jsx` (Interactive pin dropper)
- `frontend/src/components/ComplaintsMap.jsx` (OpenStreetMap markers with popups)

### Key Programming Concepts
- **Leaflet & React-Leaflet**: Open-source mapping that uses OpenStreetMap tile servers (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`).
- **Map Events Hook**: `useMapEvents({ click(e) { ... } })` intercepts click coordinates and passes them to React state.

---

## Module 8: Dashboards & Aggregate SQL Analytics

### What Problem It Solves
Provides each user role with relevant operational metrics without running slow application-level loops.

### Files
- `backend/routes/dashboards.py` (SQL aggregate queries)
- `frontend/src/pages/CitizenDashboard.jsx`, `OfficerDashboard.jsx`, `SupervisorDashboard.jsx`, `AdminDashboard.jsx`

### Key SQL Aggregate Concept
Instead of loading thousands of rows into Python, MySQL executes aggregation in a single query:
```sql
SELECT 
    COUNT(*) as total_complaints,
    SUM(CASE WHEN status IN ('Reported', 'Assigned', 'In Progress') THEN 1 ELSE 0 END) as active_count,
    SUM(CASE WHEN status IN ('Resolved', 'Verified') THEN 1 ELSE 0 END) as resolved_count,
    SUM(CASE WHEN status NOT IN ('Resolved', 'Verified', 'Rejected') AND deadline < NOW() THEN 1 ELSE 0 END) as overdue_count
FROM complaints
WHERE department_id = %s;
```

---

## Top 10 Viva & Interview Questions with Model Answers

### Q1. Why did you use Flask instead of Django for this project?
> **Answer:** Flask is a micro-framework that provides lightweight, readable routing and minimal boilerplate. For an educational project, Flask makes the request-response lifecycle and SQL operations transparent, allowing me to show exactly how HTTP requests translate into SQL queries without hidden ORM abstractions.

### Q2. How is SQL Injection prevented in CivicTrack?
> **Answer:** We never concatenate user inputs directly into SQL strings. All queries in `backend/database.py` use parameterized queries with `%s` placeholders. The MySQL connector handles escaping and sends SQL commands and user parameters separately to the database engine.

### Q3. Why did you use rule-based logic instead of Machine Learning for duplicate detection?
> **Answer:** Machine learning models are probabilistic, opaque ("black box"), require large labeled training datasets, and can hallucinate or fail unpredictably on edge cases. Rule-based detection using `difflib.SequenceMatcher` and Haversine coordinate proximity is deterministic, fast, explainable, and fully transparent for municipal audits.

### Q4. How does the SLA deadline calculation work?
> **Answer:** When a complaint is submitted, Python's `datetime.now()` is added to a configurable severity interval (24 hours for High, 72 hours for Medium, 7 days for Low) and saved in MySQL's `deadline` column. Overdue status is evaluated dynamically on request by comparing `datetime.now() > deadline` for open issues.

### Q5. What happens when a potential duplicate complaint is detected?
> **Answer:** CivicTrack does not silently reject the citizen's complaint. Instead, it displays a warning modal with the existing complaint's tracking ID and status, allowing the citizen to review it or proceed. If submitted, a record is added to `duplicate_reviews` where a supervisor can review both side-by-side and confirm or dismiss the duplicate.

### Q6. How is user authentication maintained between page refreshes in React?
> **Answer:** Upon successful login, the server returns a signed token and user profile which are saved in browser `localStorage`. When the page reloads, `AuthContext.jsx` reads `localStorage` and immediately calls `/api/auth/me` to verify that the token is valid and that the account is active in MySQL.

### Q7. How do you prevent an officer from modifying another department's complaints?
> **Answer:** In `backend/routes/workflow.py`, every status update checks `if complaint["department_id"] != user["department_id"]`. If they do not match, the server returns an HTTP 403 Forbidden error before modifying the database.

### Q8. Why did you use Leaflet and OpenStreetMap instead of Google Maps API?
> **Answer:** Google Maps requires a billing account, credit card registration, and paid API keys that can fail or incur costs during a student demonstration. OpenStreetMap and Leaflet are 100% free, open-source, and work out of the box without API keys.

### Q9. What is the difference between status `Resolved` and status `Verified`?
> **Answer:** `Resolved` is set by the Department Officer after completing physical repairs and uploading resolution evidence photos. `Verified` can only be set by the Civic Supervisor or Citizen after reviewing the evidence and confirming that the work meets quality standards.

### Q10. How does the system handle image upload security?
> **Answer:** We enforce a 5MB size limit, restrict file extensions to approved image types (`.png, .jpg, .jpeg, .webp`), generate random unique filenames using `uuid.uuid4()`, and save the files to a dedicated `uploads/` directory while storing only the relative filename in MySQL.
