# WorkFlowX Business Workflow & Transaction Documentation

## 1. Leave Day Calculation Policy

WorkFlowX uses a deterministic **inclusive calendar-day policy**:

$$\text{total\_days} = (\text{end\_date} - \text{start\_date}) \text{ in days} + 1$$

- Weekends are included in the count.
- Public holidays are not excluded separately.
- `total_days` is always computed on the backend (`backend/src/utils/dateUtils.js`); any client-supplied count is ignored.

---

## 2. Leave Request Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> pending : Employee submits valid request
    pending --> approved : Assigned Manager / Admin approves (ACID TX + Balance Deducted)
    pending --> rejected : Assigned Manager / Admin rejects (ACID TX + Remarks Saved)
    pending --> cancelled : Employee cancels own pending request
    approved --> [*]
    rejected --> [*]
    cancelled --> [*]
```

---

## 3. End-to-End Approval Workflow

```mermaid
flowchart TD
    A[Employee submits leave request] --> B{start_date >= today AND end_date >= start_date?}
    B -- No --> ERR1[400 Bad Request]
    B -- Yes --> C{Manager assigned AND balance sufficient?}
    C -- No --> ERR2[400 Bad Request]
    C -- Yes --> D{Any overlapping pending/approved leave?}
    D -- Yes --> ERR3[409 Conflict]
    D -- No --> E[Insert leave_requests status='pending']

    E --> F{Manager or Admin acts}
    F -- Reject --> G[TX: Lock row -> Verify pending -> Update status='rejected' -> Insert leave_approvals]
    F -- Cancel by Owner --> H[TX: Lock row -> Verify pending & owner -> Update status='cancelled']
    F -- Approve --> I[TX: BEGIN TRANSACTION]
    I --> J[SELECT ... FOR UPDATE on leave_requests]
    J --> K{Status == pending AND no existing leave_approvals?}
    K -- No --> RB1[ROLLBACK -> 409 Conflict]
    K -- Yes --> L[SELECT ... FOR UPDATE on leave_balances]
    L --> M{remaining_days >= total_days?}
    M -- No --> RB2[ROLLBACK -> 400 Insufficient Balance]
    M -- Yes --> N[UPDATE leave_balances SET used_days = used_days + total_days]
    N --> O[UPDATE leave_requests SET status = 'approved']
    O --> P[INSERT INTO leave_approvals]
    P --> Q{All queries succeeded?}
    Q -- Yes --> R[COMMIT]
    Q -- No --> RB3[ROLLBACK]
```

---

## 4. Concurrency & Race-Condition Protection

Suppose a manager double-clicks **Approve**, or two sessions attempt to approve the same request simultaneously:

1. Session A enters `withTransaction` and runs `SELECT * FROM leave_requests WHERE id = ? FOR UPDATE`, acquiring an InnoDB exclusive row lock.
2. Session B blocks on the same `FOR UPDATE` query until Session A commits.
3. Session A verifies `status === 'pending'`, checks `leave_balances ... FOR UPDATE`, increments `used_days`, sets `status = 'approved'`, inserts `leave_approvals`, and commits.
4. Session B resumes, reads `status === 'approved'`, and immediately aborts with `409 Conflict` (`ROLLBACK`).
5. Even if application logic were bypassed, `UNIQUE KEY uq_leave_approvals_request (leave_request_id)` and `CHECK (used_days <= total_days)` in MySQL prevent duplicate approvals or negative balances.

---

## 5. Why Cancellation Never Reverses Balances

Per business policy:
- Only `pending` requests can be cancelled via `PATCH /api/leaves/:id/cancel`.
- Because leave balances are deducted **only upon approval** (never on submission), cancelling a `pending` request requires no balance adjustment.
- Approved requests return `409 Conflict` on the ordinary cancellation endpoint so approved leave records and deducted balances remain auditable and cannot be silently altered.

