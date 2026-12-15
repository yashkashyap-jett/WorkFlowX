# WorkFlowX – Employee Management & Workflow System

WorkFlowX is a full-stack relational HR and leave workflow management platform built to demonstrate production-grade SQL schema design, ACID transaction handling, role-based access control (RBAC), REST API architecture, and enterprise SaaS UI design.

---

## 1. Project Overview & Problem Statement

Organizations frequently struggle with informal leave approvals (spreadsheets, chat messages, or email threads) that cause:
- Overlapping leave schedules and understaffed teams
- Stale or inaccurate leave balance calculations
- Duplicate deductions caused by concurrent approvals
- Missing approval audit trails and weak role boundaries

**WorkFlowX** solves these problems with a normalized MySQL relational schema, backend-enforced business rules, row-locked MySQL transactions (`SELECT ... FOR UPDATE`), parameterized SQL queries, and role-tailored React dashboards for **Admins**, **Managers**, and **Employees**.

---

## 2. Features

- **Role-Based Access Control (Admin, Manager, Employee)** enforced on every backend route and React view.
- **Employee & Department Management (Admin):** Create, edit, search, filter, paginate, assign departments and reporting managers, and enforce referential integrity on deletion.
- **Leave Submission Workflow:** Backend calendar-day calculation, past-date rejection, balance verification, overlap detection (`pending` + `approved`), and automatic manager routing.
- **ACID Transactional Leave Approval:** Row-level locking (`FOR UPDATE`), re-verified leave balance during approval, atomic balance deduction, status transition, and immutable `leave_approvals` audit record with automatic rollback on failure.
- **Leave Rejection & Cancellation:** Managers record rejection remarks without deducting balances; employees can cancel only their own `pending` requests.
- **Role-Specific Dashboards & SQL Reports:** Live aggregations for headcount distribution, pending queues, balance utilization, and approval audit history.

---

## 3. Technology Stack

### Frontend
- React.js (Vite)
- JavaScript (ES Modules)
- Tailwind CSS v4
- React Router v7
- Axios (centralized client with JWT interceptor)
- React Context API (Auth & Toast state)
- Lucide React Icons

### Backend
- Node.js & Express.js
- MySQL 8.0+ (`mysql2/promise`)
- JSON Web Tokens (`jsonwebtoken`)
- `bcrypt` password hashing
- `express-validator` request validation
- `dotenv` & `cors`

### Testing & Tooling
- Vitest & Supertest
- Postman Collection (`postman/WorkFlowX.postman_collection.json`)
- SQL diagnostic & verification scripts (`database/queries.sql`)

---

## 4. Architecture & Folder Structure

The backend follows a layered MVC-style architecture (`Routes -> Validators -> Controllers -> Services -> Models -> MySQL Pool`):

```text
WorkFlowX/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment variables & MySQL connection/transaction pool
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── middleware/      # JWT authentication, RBAC authorization, validation, error handling
│   │   ├── models/          # Parameterized SQL queries & row-locked transaction queries
│   │   ├── routes/          # Express route definitions
│   │   ├── services/        # Business rules, overlap checks, ACID transaction orchestration
│   │   ├── utils/           # AppError, API response helpers, inclusive date utils, DB verifier
│   │   ├── validators/      # express-validator schemas
│   │   ├── app.js           # Express application setup
│   │   └── server.js        # Server entrypoint
│   ├── tests/               # Vitest + Supertest automated backend test suite
│   ├── .env.example
│   └── package.json
├── database/
│   ├── schema.sql           # DDL for workflowx_db (tables, FKs, indexes, check constraints)
│   ├── seed.sql             # Sample departments, users (bcrypt hashes), balances, leaves, approvals
│   └── queries.sql          # Analytical & integrity verification SQL queries
├── docs/
│   ├── database-design.md
│   ├── api-documentation.md
│   └── workflow-documentation.md
├── frontend/
│   ├── src/
│   │   ├── api/             # Centralized Axios instance & resource API modules
│   │   ├── components/      # AppLayout, ProtectedRoute, ModalDialog, ConfirmDialog, Table UI
│   │   ├── context/         # AuthContext & ToastContext
│   │   ├── pages/           # Login, Role Dashboards, Employees, Departments, Leaves, Reports, Profile
│   │   ├── utils/           # Date formatting & inclusive day preview helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── postman/
│   └── WorkFlowX.postman_collection.json
└── README.md
```

---

## 5. Database Schema & Relationships

### ER Diagram

```mermaid
erDiagram
    departments ||--o{ employees : "has"
    employees ||--o{ employees : "manages"
    employees ||--o{ leave_requests : "submits"
    employees ||--o{ leave_balances : "holds"
    leave_requests ||--o| leave_approvals : "has audit decision"
    employees ||--o{ leave_approvals : "decides"

    departments {
        INT id PK
        VARCHAR department_name UK
        TEXT description
        TIMESTAMP created_at
    }
    employees {
        INT id PK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password_hash
        ENUM role
        INT department_id FK
        INT manager_id FK
        VARCHAR phone
        VARCHAR designation
        DATE joining_date
    }
    leave_requests {
        INT id PK
        INT employee_id FK
        ENUM leave_type
        DATE start_date
        DATE end_date
        INT total_days
        TEXT reason
        ENUM status
    }
    leave_balances {
        INT id PK
        INT employee_id FK
        ENUM leave_type
        INT total_days
        INT used_days
    }
    leave_approvals {
        INT id PK
        INT leave_request_id UK,FK
        INT manager_id FK
        ENUM decision
        TEXT remarks
        TIMESTAMP decided_at
    }
```

### Key Relational Design Choices
- **Self-referencing `employees.manager_id`:** Models reporting hierarchy cleanly without duplicating manager tables (guarded by `BEFORE INSERT`/`BEFORE UPDATE` triggers `trg_employees_no_self_manager_*`).
- **`ON DELETE RESTRICT` on `leave_requests.employee_id`, `leave_approvals.leave_request_id`, and `leave_approvals.manager_id`:** Prevents accidental deletion of employees or requests from destroying historical approval audit records.
- **`UNIQUE (employee_id, leave_type)` on `leave_balances`:** Guarantees one balance row per employee and leave type, paired with `CHECK (used_days <= total_days)`.
- **`UNIQUE (leave_request_id)` on `leave_approvals`:** Enforces single-decision immutability at the database level.

See [docs/database-design.md](./docs/database-design.md) for the complete schema rationale.

---

## 6. Business Workflow

```mermaid
flowchart LR
    Sub[Employee Submits Leave] --> Val{Valid Dates, Balance & No Overlap?}
    Val -- No --> Err[400 / 409 Error]
    Val -- Yes --> Pend[Status: pending]
    Pend --> Act{Manager / Admin Decision}
    Act -- Approve --> Tx[MySQL TX: FOR UPDATE Lock -> Re-check Balance -> Deduct used_days -> Update Status -> Insert leave_approvals]
    Act -- Reject --> Rej[MySQL TX: Update Status = rejected -> Insert leave_approvals with Remarks]
    Pend -- Owner Cancels --> Can[Status: cancelled - Balance Untouched]
```

**Leave Calculation Policy:** Leave days are calculated on the backend as **inclusive calendar days** (`end_date - start_date + 1`), including weekends; public holidays are not deducted separately.

See [docs/workflow-documentation.md](./docs/workflow-documentation.md) for concurrency locking and rollback details.

---

## 7. Installation & Setup

### Prerequisites
- Node.js `v20+` (verified on `v24.18.0`)
- npm `v10+`
- MySQL Server `8.0+`

### 1. MySQL Database Setup
Start your local MySQL server and run the schema and seed scripts:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

Optional verification queries:
```bash
mysql -u root -p < database/queries.sql
```

### 2. Backend Configuration & Installation
```bash
cd backend
cp .env.example .env
# Edit backend/.env with your MySQL credentials and a secure JWT_SECRET
npm install
npm run db:verify
```

### 3. Frontend Configuration & Installation
```bash
cd frontend
cp .env.example .env
# Default VITE_API_BASE_URL=http://localhost:5000/api
npm install
```

---

## 8. Running the Application Locally

Start the backend API server (from `backend/`):
```bash
npm run dev
```

Start the frontend Vite dev server (from `frontend/`):
```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 9. Demo Login Credentials

All seeded accounts store bcrypt hashes in `database/seed.sql`.

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| **Admin** | Siddharth Rao | `admin@workflowx.com` | `Admin@123` |
| **Manager (Engineering)** | Priya Sharma | `priya.sharma@workflowx.com` | `Manager@123` |
| **Manager (Operations)** | Rahul Verma | `rahul.verma@workflowx.com` | `Manager@123` |
| **Employee (Engineering)** | Ananya Iyer | `ananya.iyer@workflowx.com` | `Employee@123` |
| **Employee (Engineering)** | Arjun Mehta | `arjun.mehta@workflowx.com` | `Employee@123` |
| **Employee (Engineering)** | Sneha Kapoor | `sneha.kapoor@workflowx.com` | `Employee@123` |
| **Employee (Operations)** | Vikram Nair | `vikram.nair@workflowx.com` | `Employee@123` |
| **Employee (HR)** | Meera Joshi | `meera.joshi@workflowx.com` | `Employee@123` |

---

## 10. API Endpoint Overview

- **Auth:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Employees:** `GET /api/employees`, `GET /api/employees/:id`, `POST /api/employees`, `PUT /api/employees/:id`, `DELETE /api/employees/:id`
- **Departments:** `GET /api/departments`, `POST /api/departments`, `PUT /api/departments/:id`, `DELETE /api/departments/:id`
- **Leaves:** `POST /api/leaves`, `GET /api/leaves/my-requests`, `GET /api/leaves`, `GET /api/leaves/:id`, `PATCH /api/leaves/:id/approve`, `PATCH /api/leaves/:id/reject`, `PATCH /api/leaves/:id/cancel`
- **Dashboards & Reports:** `GET /api/dashboard/admin`, `GET /api/dashboard/manager`, `GET /api/dashboard/employee`, `GET /api/reports/department-summary`, `GET /api/reports/leave-summary`

Full request/response contracts are documented in [docs/api-documentation.md](./docs/api-documentation.md).

---

## 11. Testing Instructions

Run the automated Vitest + Supertest backend suite:
```bash
cd backend
npm test
```

Import `postman/WorkFlowX.postman_collection.json` into Postman to test all endpoints interactively (the Login request automatically saves `{{token}}` into collection variables).

---

## 12. Screenshots

Run the application locally and capture views of:
- Enterprise Login Page (`/login`)
- Admin Dashboard & Department Distribution (`/dashboard`)
- Manager Pending Approvals Queue (`/dashboard` & `/leaves`)
- Employee Leave Balances & Request History (`/my-leaves`)
- SQL Analytics & Approval Audit History (`/reports`)

---

## 13. Future Enhancements

- Public holiday calendar table to optionally exclude regional holidays from leave day counts
- Email/webhook notifications on leave submission and manager decision
- CSV/PDF export for department and leave summary reports
- Automated annual leave carry-forward batch job

