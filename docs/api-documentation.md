# WorkFlowX REST API Documentation

Base URL: `http://localhost:5000/api`

All protected endpoints require the HTTP header:
```
Authorization: Bearer <jwt_token>
```

Standard JSON envelope:
```json
{
  "success": true,
  "message": "Descriptive message",
  "data": {},
  "meta": {
    "pagination": { "total": 8, "page": 1, "limit": 10, "totalPages": 1 }
  }
}
```

---

## 1. Authentication APIs

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | Authenticates email & password, returns JWT and user profile (without `password_hash`). |
| `POST` | `/api/auth/logout` | Authenticated | Confirms session termination (`200 OK`). |
| `GET` | `/api/auth/me` | Authenticated | Returns the currently authenticated user's profile. |

---

## 2. Employee APIs

| Method | Endpoint | Access | Query / Body | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/employees` | `admin`, `manager` | `?search=&departmentId=&role=&page=1&limit=10` | Admin sees all employees; Manager sees only assigned direct reports (`manager_id = req.user.id`). |
| `GET` | `/api/employees/:id` | `admin`, `manager` (team/self), `employee` (self) | — | Returns employee profile and `leave_balances`. |
| `POST` | `/api/employees` | `admin` | `name, email, password, role, department_id, manager_id, phone, designation, joining_date` | Creates employee and initializes default leave balances inside a transaction. |
| `PUT` | `/api/employees/:id` | `admin` | Partial/full employee fields | Updates employee details, department, manager, or role. |
| `DELETE` | `/api/employees/:id` | `admin` | — | Deletes employee if no leave requests or approval audit history exist (`409 Conflict` otherwise). |

---

## 3. Department APIs

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/departments` | Authenticated | Lists all departments with live employee counts. |
| `POST` | `/api/departments` | `admin` | Creates a new unique department. |
| `PUT` | `/api/departments/:id` | `admin` | Updates department name or description. |
| `DELETE` | `/api/departments/:id` | `admin` | Deletes department if no employees are assigned (`409 Conflict` if populated). |

---

## 4. Leave Workflow APIs

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/leaves` | Authenticated | Submits a pending leave request after validating dates, balance, manager assignment, and overlaps. |
| `GET` | `/api/leaves/my-requests` | Authenticated | Lists logged-in user's leave requests (paginated/filtered) plus current `balances`. |
| `GET` | `/api/leaves` | `admin`, `manager` | Admin sees all leaves; Manager sees assigned team leaves. Supports `status`, `leaveType`, `departmentId`, `startDate`, `endDate`, `search`, `page`, `limit`. |
| `GET` | `/api/leaves/:id` | `admin`, `manager` (team/self), `employee` (self) | Returns full leave details including approval audit record. |
| `PATCH` | `/api/leaves/:id/approve` | `admin`, assigned `manager` | Transactional approval: locks rows, re-checks balance, deducts `used_days`, updates status to `approved`, inserts `leave_approvals`. |
| `PATCH` | `/api/leaves/:id/reject` | `admin`, assigned `manager` | Transactional rejection: updates status to `rejected` and records `leave_approvals` with remarks; does not touch balance. |
| `PATCH` | `/api/leaves/:id/cancel` | Request owner | Cancels a `pending` request (`409 Conflict` if `approved`, `rejected`, or `cancelled`). |

---

## 5. Dashboard & Reporting APIs

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/admin` | `admin` | Returns org KPIs, department distribution, and recent leave requests. |
| `GET` | `/api/dashboard/manager` | `manager`, `admin` | Returns team headcount, pending queue with remaining balances, and team activity. |
| `GET` | `/api/dashboard/employee` | Authenticated | Returns personal profile, leave balances, request counters, and recent history. |
| `GET` | `/api/reports/department-summary` | `admin`, `manager` | SQL aggregation of headcount and leave counts per department. |
| `GET` | `/api/reports/leave-summary` | `admin`, `manager` | SQL aggregation grouped by `leave_type` and `status`, plus recent `leave_approvals` audit history. |

---

## 6. HTTP Status Codes Used

- `200 OK` – Successful read, update, approval, rejection, or cancellation
- `201 Created` – Successful employee, department, or leave request creation
- `400 Bad Request` – Validation failure, invalid date range, or insufficient leave balance
- `401 Unauthorized` – Missing, invalid, or expired JWT / invalid login credentials
- `403 Forbidden` – Role restriction or cross-team access attempt
- `404 Not Found` – Resource ID does not exist
- `409 Conflict` – Duplicate email/department, overlapping leave dates, duplicate approval, or FK audit-protection block
- `500 Internal Server Error` – Unexpected server/database failure

