# CivicTrack — Smart Civic Issue Reporting & Resolution System

**CivicTrack** is a beginner-to-moderate, full-stack municipal issue reporting and resolution portal. Built specifically for clarity, educational value, and academic demonstration, it connects citizens directly with municipal departments through transparent workflows, deterministic SLA deadlines, and rule-based duplicate detection without unnecessary complexity or machine learning.

---

## 1. Project Overview & Objectives

Local municipal administrations often struggle with scattered complaint channels, slow routing, and a lack of transparency. **CivicTrack** solves this by providing:

1. **Rule-Based Routing**: Automatic routing of civic issues (potholes, garbage, water leaks, streetlights, drainage) to responsible municipal departments using deterministic Python mapping.
2. **SLA Deadlines**: Strict, transparent resolution targets (24 hours for High severity, 72 hours for Medium, 7 days for Low).
3. **No-AI Duplicate Suggestion**: Proximity- and keyword-based similarity matching (`difflib.SequenceMatcher` + coordinate distance) to warn citizens and allow supervisors to review duplicate reports.
4. **Transparent Audit Trail**: Every status change (`Reported → Assigned → In Progress → Resolved → Verified`), work note, and photo is logged chronologically.
5. **Role-Based Access Control**: Separate portals and dashboards for Citizens, Department Officers, Supervisors, and Administrators.

---

## 2. Technology Stack & Rationale

| Layer | Technology | Why It Was Chosen |
|---|---|---|
| **Frontend** | React (Vite) | Standard functional components and hooks (`useState`, `useEffect`); no heavy state libraries. |
| **Routing** | React Router v6 | Declarative client-side routing with role-guarded `ProtectedRoute`. |
| **HTTP Client** | Axios | Clean REST requests with request interceptors for Bearer auth tokens. |
| **Maps** | Leaflet & OpenStreetMap | Free, open-source maps without paid API keys or credit card requirements. |
| **Charts** | Recharts | Simple, declarative SVG charts for department workload and issue distribution. |
| **Backend** | Python 3 & Flask | Minimalist, readable route handlers without complex metaprogramming or boilerplate. |
| **Database** | MySQL Server 8.0 | Standard relational database with parameterized queries and foreign keys. |
| **DB Connector**| `mysql-connector-python` | Official, beginner-friendly MySQL database driver. |
| **Security** | Werkzeug & itsdangerous | Industry-standard password hashing and secure session tokens. |
| **Testing** | pytest | Straightforward automated test runner for verifying APIs and business rules. |

---

## 3. User Roles & Permissions

### A. Citizen
- Public registration and login.
- Submit civic complaints with title, description, category, severity, photo upload, and optional map pin.
- Receive a unique, human-readable Tracking ID (`CT-YYYYMMDD-XXXX`).
- View only their own submitted complaints in the Citizen Portal.
- Track status history, view resolution evidence photos, and submit 1–5 star feedback ratings.
- Reopen complaints if resolutions are inadequate.

### B. Department Officer
- Assigned strictly to a municipal department (e.g. Roads, Sanitation, Water Supply).
- View only complaints belonging to their assigned department.
- Accept assigned complaints (moves status to `In Progress`).
- Submit work progress notes and upload resolution photographs when marking issues `Resolved`.
- Cannot modify complaints from other departments or alter their own role.

### C. Civic Supervisor
- Cross-department oversight: view complaints across all municipal departments.
- Assign or reassign complaints to specific officers or departments.
- Review rule-based duplicate suggestions side-by-side (confirm duplicate or mark false positive).
- Monitor SLA overdue complaints and issue official escalations.
- Review complaints marked `Resolved` and perform final `Verified` closure.

### D. System Administrator
- Overall system metrics and citizen satisfaction analytics.
- Create new municipal departments.
- Provision Officer and Supervisor staff accounts.
- Activate or deactivate user accounts.
- Inspect system-wide audit history and event logs.

---

## 4. Rule-Based Logic (No Machine Learning)

### A. Deterministic Category Routing
Implemented in `backend/services/routing.py`:
```python
CATEGORY_DEPARTMENT_MAP = {
    "Potholes and road damage": "Roads and Infrastructure",
    "Garbage accumulation": "Sanitation and Waste Management",
    "Water leakage": "Water Supply",
    "Broken streetlights": "Electrical Department",
    "Blocked drains": "Drainage and Sewerage",
    "Other civic problems": "General Administration"
}
```

### B. Priority Resolution Targets (SLAs)
- **High Severity**: 24-hour target (`now + timedelta(hours=24)`)
- **Medium Severity**: 72-hour target (`now + timedelta(hours=72)`)
- **Low Severity**: 7-day target (`now + timedelta(days=7)`)

Overdue status is calculated dynamically on request:
`now > deadline and status not in ('Resolved', 'Verified', 'Rejected')`.

### C. Rule-Based Duplicate Detection
Implemented in `backend/services/duplicate_detector.py`:
1. Compares against open complaints in the same category from the last 30 days.
2. **Geographical Proximity**: If both complaints have coordinates, calculates distance via the Haversine formula. Coordinates $\le 500\text{ meters}$ are flagged.
3. **Keyword Overlap & String Similarity**: Uses `difflib.SequenceMatcher` to compute similarity ratios on titles and descriptions.
4. Matches $\ge 60\%$ similarity trigger a pre-submission warning to the citizen and record a pending review for the supervisor in `duplicate_reviews`.

---

## 5. Database Schema

The database uses clean, normalized tables with foreign keys and indexes:

```text
departments (id, name, description, created_at)
  └── users (id, name, email, password_hash, role, department_id, is_active, created_at)
        └── complaints (id, tracking_id, citizen_id, title, description, category, severity,
                        status, department_id, location_text, latitude, longitude,
                        complaint_image, resolution_image, assigned_officer_id, deadline,
                        is_escalated, rejection_reason, created_at, updated_at, resolved_at)
              ├── complaint_history (id, complaint_id, changed_by, old_status, new_status, note, created_at)
              ├── duplicate_reviews (id, complaint_id, possible_duplicate_id, similarity_score, reviewed_by, decision, notes, created_at)
              └── feedback (id, complaint_id, citizen_id, rating, comments, created_at)
```

---

## 6. Project Structure

```text
CivicTrack/
├── backend/
│   ├── app.py                     # Main Flask application & CORS setup
│   ├── config.py                  # Environment settings & upload folder configuration
│   ├── database.py                # Parameterized MySQL query helpers (execute_query, fetch_one, fetch_all)
│   ├── schema.sql                 # MySQL schema definitions with CREATE TABLE IF NOT EXISTS
│   ├── seed.py                    # Database initialization & demo account seeding
│   ├── requirements.txt           # Python dependencies
│   ├── .env                       # Local database credentials (Git-ignored)
│   ├── .env.example               # Template environment configuration
│   ├── uploads/                   # Stored complaint and resolution photos
│   ├── routes/
│   │   ├── auth.py                # Citizen registration, login, /api/auth/me
│   │   ├── complaints.py          # CRUD complaints, file upload, tracking lookup
│   │   ├── workflow.py            # Status transitions, assign officer, escalations, reopen
│   │   ├── duplicates.py          # Duplicate reviews and supervisor resolution
│   │   ├── dashboards.py          # Aggregated metrics for all 4 roles
│   │   ├── departments.py         # Department listings & admin creation
│   │   ├── admin.py               # Officer creation, user activation/deactivation, audit logs
│   │   └── feedback.py            # Citizen ratings and comments
│   ├── services/
│   │   ├── routing.py             # Rule-based category routing & SLA deadline calculation
│   │   ├── duplicate_detector.py  # difflib & geographic coordinate proximity matching
│   │   └── auth_helpers.py        # Token generation, @login_required, @role_required
│   └── tests/
│       ├── conftest.py            # Pytest test fixtures and auth headers
│       └── test_civictrack.py     # 12 automated unit and integration tests
├── frontend/
│   ├── index.html                 # Shell with Leaflet CSS link
│   ├── package.json               # Frontend dependencies & scripts
│   ├── vite.config.js             # Vite development server config
│   ├── .env                       # Frontend API URL configuration
│   ├── .env.example
│   └── src/
│       ├── main.jsx               # Entry point
│       ├── App.jsx                # Router & role-based route guards
│       ├── index.css              # Custom styling, design tokens, badges, and responsive tables
│       ├── context/
│       │   └── AuthContext.jsx    # React authentication provider and useAuth hook
│       ├── services/
│       │   └── api.js             # Axios client with request interceptor & REST helpers
│       ├── components/
│       │   ├── Navbar.jsx         # Role-aware responsive navigation bar
│       │   ├── Footer.jsx         # Accessible footer
│       │   ├── ProtectedRoute.jsx # Client-side route guard
│       │   ├── StatusBadge.jsx    # Status pills with icons
│       │   ├── SeverityBadge.jsx  # Severity pills (Low, Medium, High)
│       │   ├── LocationPicker.jsx # Leaflet map coordinate picker
│       │   ├── ComplaintsMap.jsx  # OpenStreetMap view showing multiple complaint markers
│       │   └── QuickTrackModal.jsx# Instant lookup modal by Tracking ID
│       └── pages/
│           ├── HomePage.jsx               # Hero landing page, public issue map, and stats
│           ├── LoginPage.jsx              # Login with 1-click demo role selector
│           ├── RegisterPage.jsx           # Citizen registration
│           ├── CitizenDashboard.jsx       # Citizen metric cards, recent issues, and map
│           ├── SubmitComplaintPage.jsx    # Report issue form with live duplicate warnings
│           ├── MyComplaintsPage.jsx       # Citizen complaint list with filters
│           ├── ComplaintDetailPage.jsx    # Details, timeline, photos, feedback, and reopen
│           ├── OfficerDashboard.jsx       # Department queue, SLA overdue filter, and stats
│           ├── OfficerComplaintPage.jsx   # Officer status update form & photo upload
│           ├── SupervisorDashboard.jsx    # Cross-department charts (Recharts) & overview
│           ├── DuplicateReviewPage.jsx    # Side-by-side duplicate review tool
│           ├── OverdueComplaintsPage.jsx  # Overdue issues list and escalation modal
│           ├── AdminDashboard.jsx         # Admin system metrics and status chart
│           ├── AdminManagementPage.jsx    # Manage departments, create staff, audit logs
│           └── NotFoundPage.jsx           # 404 page
├── docs/
│   └── LEARNING_GUIDE.md          # Module-by-module educational viva guide
├── .gitignore                     # Git protection for .env, uploads, and node_modules
└── README.md                      # Complete project documentation
```

---

## 7. Installation & Quick Start Guide (Windows / VS Code)

### Prerequisites
- **Python 3.10+** (tested on Python 3.14)
- **Node.js v18+** (tested on Node v24)
- **MySQL Server 8.0+** (running locally on port 3306)

---

### Step 1: Clone or Open Project in VS Code
Open terminal in the project root directory (`Mark1`):
```powershell
cd c:\Users\jayan\OneDrive\Desktop\Mark1
```

---

### Step 2: Configure Backend Environment Variables
Copy `.env.example` to `backend/.env`:
```powershell
copy backend\.env.example backend\.env
```
Open `backend/.env` in VS Code and set your local MySQL password:
```ini
FLASK_APP=app.py
FLASK_ENV=development
SECRET_KEY=civictrack_secret_key_demo
PORT=5000

DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password_here
DB_NAME=civictrack_db

UPLOAD_FOLDER=uploads
MAX_CONTENT_LENGTH=5242880
```

> [!NOTE]
> Database setup and seeding scripts use `CREATE DATABASE IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS`, making them safe to re-run without dropping existing data.

---

### Step 3: Install Python Dependencies & Initialize Database
Install backend packages:
```powershell
python -m pip install -r backend/requirements.txt
```

Initialize the MySQL database and seed demo data:
```powershell
python backend/seed.py
```
*Output will confirm departments, 4 role demo accounts, and sample complaints created successfully.*

---

### Step 4: Install Frontend Dependencies
In a new terminal window:
```powershell
cd frontend
npm install
```

---

### Step 5: Start the Application

**Terminal 1 — Run Flask Backend:**
```powershell
cd backend
python app.py
```
*Backend runs on `http://localhost:5000`.*

**Terminal 2 — Run Vite Frontend:**
```powershell
cd frontend
npm run dev
```
*Frontend runs on `http://localhost:5173`.*

Open your browser and navigate to: **`http://localhost:5173`**

---

## 8. Demo Accounts Reference

The login page includes **1-Click Demo Selectors** for instant testing:

| Role | Email | Password | Assigned Scope |
|---|---|---|---|
| **Citizen** | `priya.citizen@example.com` | `Citizen@123` | Indiranagar resident; reports issues |
| **Citizen** | `rahul.citizen@example.com` | `Citizen@123` | HSR Layout resident; reports issues |
| **Roads Officer** | `roads.officer@civictrack.org` | `Officer@123` | Roads and Infrastructure Department |
| **Water Officer** | `water.officer@civictrack.org` | `Officer@123` | Water Supply Department |
| **Sanitation Officer** | `sanitation.officer@civictrack.org` | `Officer@123` | Sanitation and Waste Management |
| **Electrical Officer** | `electrical.officer@civictrack.org` | `Officer@123` | Electrical Department |
| **Drainage Officer** | `drainage.officer@civictrack.org` | `Officer@123` | Drainage and Sewerage Department |
| **Supervisor** | `supervisor@civictrack.org` | `Supervisor@123` | Cross-department oversight, SLA escalations |
| **Administrator** | `admin@civictrack.org` | `Admin@123` | User provisioning, departments, audit logs |

---

## 9. Automated Testing with pytest

Run the complete backend test suite from the root directory:
```powershell
python -m pytest backend/tests/test_civictrack.py -v
```

### Verified Test Cases (12/12 Passing)
- `test_auth_login_successful`: Valid credentials return signed Bearer token.
- `test_auth_login_invalid_password`: Returns HTTP 401 on incorrect password.
- `test_citizen_registration`: Registers citizen account and denies unauthorized officer self-registration.
- `test_department_routing_logic`: Verifies deterministic category-to-department dictionary.
- `test_sla_deadline_calculation`: Verifies 24h, 72h, and 7-day target resolution windows.
- `test_citizen_submit_complaint_and_tracking_id`: Generates unique `CT-` ID and stores initial audit history.
- `test_officer_department_isolation`: Verifies Water Officer cannot update Roads department issues (HTTP 403).
- `test_valid_and_invalid_status_workflow`: Prevents illegal transitions (e.g. Assigned to Verified).
- `test_supervisor_escalation`: Escalates overdue complaints and records audit note.
- `test_rule_based_duplicate_detection`: Matches complaints with $\ge 60\%$ similarity based on location proximity and keywords.
- `test_feedback_submission`: Allows citizen rating (1–5 stars) on resolved complaints.
- `test_dashboards_endpoints`: Verifies aggregate metric endpoints for Citizen and Supervisor portals.

---

## 10. Suggested Learning Order for Students

To study this project and understand how the full-stack architecture works:

1. **Database Schema (`backend/schema.sql`)**: Understand how tables relate using foreign keys (`citizen_id`, `department_id`, `assigned_officer_id`).
2. **Database Helper (`backend/database.py`)**: Learn how parameterized SQL queries protect against SQL injection.
3. **Business Rules (`backend/services/routing.py` & `duplicate_detector.py`)**: Examine the clean Python logic for SLA calculation, category mapping, and duplicate detection using `difflib`.
4. **Authentication & RBAC (`backend/services/auth_helpers.py` & `routes/auth.py`)**: See how `@login_required` and `@role_required` enforce permissions on API routes.
5. **Workflow State Machine (`backend/routes/workflow.py`)**: Understand how valid state transitions are enforced and how audit trail records are created.
6. **Frontend REST Client (`frontend/src/services/api.js`)**: Learn how Axios request interceptors attach Bearer tokens.
7. **Frontend State & Navigation (`frontend/src/App.jsx` & `pages/`)**: Study how React functional components, `useState`, and `useEffect` load data and render interactive UI components.
8. **Learning Guide (`docs/LEARNING_GUIDE.md`)**: Read the in-depth module explanations and viva preparation questions.
