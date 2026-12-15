-- =============================================================================
-- WorkFlowX - Seed Data
-- Demo credentials (passwords are stored exclusively as bcrypt hashes):
--   Admin:    admin@workflowx.com         / Admin@123
--   Manager:  priya.sharma@workflowx.com  / Manager@123
--   Manager:  rahul.verma@workflowx.com   / Manager@123
--   Employee: ananya.iyer@workflowx.com   / Employee@123
--   Employee: arjun.mehta@workflowx.com   / Employee@123
--   Employee: sneha.kapoor@workflowx.com  / Employee@123
--   Employee: vikram.nair@workflowx.com   / Employee@123
--   Employee: meera.joshi@workflowx.com   / Employee@123
-- =============================================================================

USE workflowx_db;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE leave_approvals;
TRUNCATE TABLE leave_balances;
TRUNCATE TABLE leave_requests;
TRUNCATE TABLE employees;
TRUNCATE TABLE departments;
SET FOREIGN_KEY_CHECKS = 1;

-- -----------------------------------------------------------------------------
-- 1. Departments (3 departments)
-- -----------------------------------------------------------------------------
INSERT INTO departments (id, department_name, description) VALUES
  (1, 'Engineering', 'Software development, architecture, QA, and platform reliability.'),
  (2, 'Operations', 'Business operations, logistics, vendor coordination, and service delivery.'),
  (3, 'Human Resources', 'Talent management, employee relations, compliance, and administration.');

-- -----------------------------------------------------------------------------
-- 2. Employees (1 Admin, 2 Managers, 5 Employees)
-- -----------------------------------------------------------------------------
INSERT INTO employees (
  id, name, email, password_hash, role, department_id, manager_id, phone, designation, joining_date
) VALUES
  (1, 'Siddharth Rao', 'admin@workflowx.com', '$2b$10$Rlam5SA6Yfc6j08NABQHL.qbW1ZUmmaiuU5v3l21wGCvlK93p1XmG', 'admin', 3, NULL, '+91-9876500001', 'System Administrator', '2024-01-15'),
  (2, 'Priya Sharma', 'priya.sharma@workflowx.com', '$2b$10$D3AQCOzHLOmAagnWSu/NO.lahyKIk94ESsqHHB8zNgtH2Mw/BVt.O', 'manager', 1, 1, '+91-9876500002', 'Engineering Manager', '2024-03-01'),
  (3, 'Rahul Verma', 'rahul.verma@workflowx.com', '$2b$10$D3AQCOzHLOmAagnWSu/NO.lahyKIk94ESsqHHB8zNgtH2Mw/BVt.O', 'manager', 2, 1, '+91-9876500003', 'Operations Manager', '2024-04-10'),
  (4, 'Ananya Iyer', 'ananya.iyer@workflowx.com', '$2b$10$4hGXJX7hqczuOkMQkqWrje8AlrT2hpwAEII.9KXR8lVtKEZ5ACUve', 'employee', 1, 2, '+91-9876500004', 'Senior Software Engineer', '2024-06-15'),
  (5, 'Arjun Mehta', 'arjun.mehta@workflowx.com', '$2b$10$4hGXJX7hqczuOkMQkqWrje8AlrT2hpwAEII.9KXR8lVtKEZ5ACUve', 'employee', 1, 2, '+91-9876500005', 'Backend Developer', '2024-08-01'),
  (6, 'Sneha Kapoor', 'sneha.kapoor@workflowx.com', '$2b$10$4hGXJX7hqczuOkMQkqWrje8AlrT2hpwAEII.9KXR8lVtKEZ5ACUve', 'employee', 1, 2, '+91-9876500006', 'QA Analyst', '2025-01-10'),
  (7, 'Vikram Nair', 'vikram.nair@workflowx.com', '$2b$10$4hGXJX7hqczuOkMQkqWrje8AlrT2hpwAEII.9KXR8lVtKEZ5ACUve', 'employee', 2, 3, '+91-9876500007', 'Operations Specialist', '2025-02-20'),
  (8, 'Meera Joshi', 'meera.joshi@workflowx.com', '$2b$10$4hGXJX7hqczuOkMQkqWrje8AlrT2hpwAEII.9KXR8lVtKEZ5ACUve', 'employee', 3, 3, '+91-9876500008', 'HR Coordinator', '2025-04-05');

-- -----------------------------------------------------------------------------
-- 3. Leave Balances (Annual = 15, Sick = 10, Casual = 7 per employee)
--    used_days matches approved leave_requests below.
-- -----------------------------------------------------------------------------
INSERT INTO leave_balances (employee_id, leave_type, total_days, used_days) VALUES
  (1, 'annual', 15, 0), (1, 'sick', 10, 0), (1, 'casual', 7, 0),
  (2, 'annual', 15, 0), (2, 'sick', 10, 0), (2, 'casual', 7, 0),
  (3, 'annual', 15, 0), (3, 'sick', 10, 0), (3, 'casual', 7, 0),
  (4, 'annual', 15, 3), (4, 'sick', 10, 0), (4, 'casual', 7, 0),
  (5, 'annual', 15, 0), (5, 'sick', 10, 2), (5, 'casual', 7, 0),
  (6, 'annual', 15, 0), (6, 'sick', 10, 0), (6, 'casual', 7, 0),
  (7, 'annual', 15, 0), (7, 'sick', 10, 0), (7, 'casual', 7, 0),
  (8, 'annual', 15, 0), (8, 'sick', 10, 1), (8, 'casual', 7, 0);

-- -----------------------------------------------------------------------------
-- 4. Leave Requests (9 requests across pending, approved, rejected, cancelled)
-- -----------------------------------------------------------------------------
INSERT INTO leave_requests (
  id, employee_id, leave_type, start_date, end_date, total_days, reason, status
) VALUES
  (1, 4, 'annual', '2026-10-12', '2026-10-14', 3, 'Planned family travel to Kerala.', 'approved'),
  (2, 5, 'sick', '2026-11-03', '2026-11-04', 2, 'Seasonal viral fever and rest advised by physician.', 'approved'),
  (3, 7, 'casual', '2026-11-18', '2026-11-19', 2, 'Personal errands and banking documentation.', 'rejected'),
  (4, 6, 'casual', '2026-12-01', '2026-12-01', 1, 'Home appliance installation.', 'cancelled'),
  (5, 4, 'casual', '2027-01-08', '2027-01-09', 2, 'Attending sister wedding ceremony.', 'pending'),
  (6, 5, 'annual', '2027-01-18', '2027-01-22', 5, 'Winter annual break.', 'pending'),
  (7, 7, 'annual', '2027-02-02', '2027-02-04', 3, 'Out-of-station family commitment.', 'pending'),
  (8, 8, 'sick', '2026-12-10', '2026-12-10', 1, 'Dental procedure and recovery.', 'approved'),
  (9, 8, 'annual', '2027-02-10', '2027-02-12', 3, 'Short personal break.', 'pending');

-- -----------------------------------------------------------------------------
-- 5. Leave Approvals (Audit records for approved/rejected requests)
-- -----------------------------------------------------------------------------
INSERT INTO leave_approvals (leave_request_id, manager_id, decision, remarks) VALUES
  (1, 2, 'approved', 'Approved. Handover notes look complete.'),
  (2, 2, 'approved', 'Approved. Please rest well and recover.'),
  (3, 3, 'rejected', 'Rejected due to overlapping month-end inventory audit.'),
  (8, 3, 'approved', 'Approved. Feel better soon.');

