# WorkFlowX Database Design Documentation

## 1. Design Philosophy

WorkFlowX is backed by MySQL 8.0+ using the InnoDB storage engine (`utf8mb4_unicode_ci`) to guarantee ACID compliance, foreign-key referential integrity, row-level locking (`SELECT ... FOR UPDATE`), and check constraints.

Every schema decision prioritizes **auditability**, **consistency**, and **race-condition prevention**:

- **Zero derived-state drift:** Leave balances live in `leave_balances`, and updates occur strictly inside database transactions alongside `leave_requests` and `leave_approvals`.
- **Audit preservation:** Deleting an employee or leave request cannot silently wipe historical approval records (`ON DELETE RESTRICT`).
- **Database-enforced invariants:** Unique constraints and `CHECK` constraints act as a second line of defense beneath backend service validation.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    departments ||--o{ employees : "contains"
    employees ||--o{ employees : "manages (manager_id)"
    employees ||--o{ leave_requests : "submits"
    employees ||--o{ leave_balances : "owns"
    leave_requests ||--o| leave_approvals : "decided by"
    employees ||--o{ leave_approvals : "approves/rejects"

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
        TIMESTAMP created_at
        TIMESTAMP updated_at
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
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    leave_balances {
        INT id PK
        INT employee_id FK
        ENUM leave_type
        INT total_days
        INT used_days
        TIMESTAMP created_at
        TIMESTAMP updated_at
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

---

## 3. Table-by-Table Rationale

### `departments`
- Stores organizational divisions.
- `department_name` is `UNIQUE` to prevent duplicate division names such as `"Engineering"` and `"engineering"`.
- Referenced by `employees.department_id` with `ON DELETE RESTRICT`, preventing accidental deletion of departments that still have assigned staff.

### `employees`
- Stores all authenticated actors (`admin`, `manager`, `employee`) in one normalized table with `role ENUM('admin', 'manager', 'employee')`.
- `email` has a `UNIQUE` index (`uq_employees_email`) to enforce unique login identities.
- `manager_id` is a **self-referencing foreign key** pointing back to `employees.id` (`ON DELETE SET NULL ON UPDATE CASCADE`). `BEFORE INSERT` and `BEFORE UPDATE` triggers (`trg_employees_no_self_manager_ins`, `trg_employees_no_self_manager_upd`) ensure an employee cannot be assigned as their own manager (MySQL 8 does not permit `CHECK` constraints on columns with cascading foreign-key actions).
- `password_hash` stores only bcrypt hashes and is never returned by safe `SELECT` projections.

### `leave_requests`
- Captures every leave application (`annual`, `sick`, `casual`) and its lifecycle (`pending`, `approved`, `rejected`, `cancelled`).
- `CHECK (end_date >= start_date)` and `CHECK (total_days > 0)` prevent invalid date intervals at the storage layer.
- Composite indexes `(employee_id, status)` and `(start_date, end_date)` optimize overlap detection and filtered pagination.
- `ON DELETE RESTRICT` ensures an employee with leave history cannot be hard-deleted.

### `leave_balances`
- Maintains per-employee entitlement (`total_days`) and consumption (`used_days`) for each `leave_type`.
- `UNIQUE (employee_id, leave_type)` guarantees exactly one balance row per employee and leave category.
- `CHECK (used_days <= total_days)` prevents negative remaining balances even under unexpected concurrent writes.
- `ON DELETE CASCADE` removes unused balance allocations only when an employee without leave/approval history is safely deleted.

### `leave_approvals`
- Provides an immutable audit record of who approved or rejected a request (`manager_id`), when (`decided_at`), and why (`remarks`).
- `UNIQUE (leave_request_id)` guarantees at the database level that **a leave request can never be approved or rejected twice**.
- Both `leave_request_id` and `manager_id` use `ON DELETE RESTRICT` so neither deleting a request nor deleting a manager can erase historical approval records.

