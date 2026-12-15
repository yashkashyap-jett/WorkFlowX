-- =============================================================================
-- WorkFlowX - Diagnostic & Verification SQL Queries
-- Demonstrates relational SQL, joins, aggregations, constraint validation,
-- overlap detection, and transactional workflow logic for System Analyst review.
-- =============================================================================

USE workflowx_db;

-- 1. Organization Directory with Department & Manager Self-Join
SELECT
  e.id,
  e.name,
  e.email,
  e.role,
  e.designation,
  d.department_name,
  m.name AS manager_name,
  e.joining_date
FROM employees e
LEFT JOIN departments d ON e.department_id = d.id
LEFT JOIN employees m ON e.manager_id = m.id
ORDER BY d.department_name, e.role, e.name;

-- 2. Department-wise Headcount & Active Leave Summary
SELECT
  d.id AS department_id,
  d.department_name,
  COUNT(DISTINCT e.id) AS total_employees,
  COUNT(DISTINCT CASE WHEN lr.status = 'pending' THEN lr.id END) AS pending_leaves,
  COUNT(DISTINCT CASE WHEN lr.status = 'approved' THEN lr.id END) AS approved_leaves,
  COALESCE(SUM(CASE WHEN lr.status = 'approved' THEN lr.total_days ELSE 0 END), 0) AS total_approved_days
FROM departments d
LEFT JOIN employees e ON e.department_id = d.id
LEFT JOIN leave_requests lr ON lr.employee_id = e.id
GROUP BY d.id, d.department_name
ORDER BY total_employees DESC, d.department_name ASC;

-- 3. Employee Leave Balance Audit (Allocated vs Used vs Remaining)
SELECT
  e.id AS employee_id,
  e.name AS employee_name,
  d.department_name,
  lb.leave_type,
  lb.total_days,
  lb.used_days,
  (lb.total_days - lb.used_days) AS remaining_days
FROM leave_balances lb
INNER JOIN employees e ON e.id = lb.employee_id
LEFT JOIN departments d ON d.id = e.department_id
ORDER BY e.id, lb.leave_type;

-- 4. Pending Leave Requests Queue with Manager & Current Remaining Balance
SELECT
  lr.id AS request_id,
  emp.name AS employee_name,
  dept.department_name,
  mgr.name AS assigned_manager,
  lr.leave_type,
  lr.start_date,
  lr.end_date,
  lr.total_days AS requested_days,
  (lb.total_days - lb.used_days) AS remaining_balance,
  lr.reason,
  lr.created_at
FROM leave_requests lr
INNER JOIN employees emp ON emp.id = lr.employee_id
LEFT JOIN departments dept ON dept.id = emp.department_id
LEFT JOIN employees mgr ON mgr.id = emp.manager_id
LEFT JOIN leave_balances lb
  ON lb.employee_id = lr.employee_id
  AND lb.leave_type = lr.leave_type
WHERE lr.status = 'pending'
ORDER BY lr.created_at ASC;

-- 5. Complete Leave Approval Audit Trail
SELECT
  lr.id AS request_id,
  emp.name AS employee_name,
  lr.leave_type,
  lr.start_date,
  lr.end_date,
  lr.total_days,
  lr.status AS current_status,
  la.decision,
  approver.name AS decided_by,
  la.remarks,
  la.decided_at
FROM leave_requests lr
INNER JOIN employees emp ON emp.id = lr.employee_id
LEFT JOIN leave_approvals la ON la.leave_request_id = lr.id
LEFT JOIN employees approver ON approver.id = la.manager_id
ORDER BY lr.created_at DESC;

-- 6. Overlap Detection Check (Example for employee_id = 4, dates 2027-01-10 to 2027-01-12)
SELECT
  id,
  leave_type,
  start_date,
  end_date,
  status
FROM leave_requests
WHERE employee_id = 4
  AND status IN ('pending', 'approved')
  AND start_date <= '2027-01-12'
  AND end_date >= '2027-01-10';

-- 7. Data Integrity Verification: Check for Balance Mismatch Between Approved Leaves & Used Days
SELECT
  e.id AS employee_id,
  e.name,
  lb.leave_type,
  lb.used_days AS recorded_used_days,
  COALESCE(SUM(CASE WHEN lr.status = 'approved' THEN lr.total_days ELSE 0 END), 0) AS sum_approved_days
FROM leave_balances lb
INNER JOIN employees e ON e.id = lb.employee_id
LEFT JOIN leave_requests lr
  ON lr.employee_id = lb.employee_id
  AND lr.leave_type = lb.leave_type
GROUP BY e.id, e.name, lb.leave_type, lb.used_days
HAVING recorded_used_days <> sum_approved_days;

