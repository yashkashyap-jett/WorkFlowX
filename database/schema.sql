-- =============================================================================
-- WorkFlowX - Employee Management & Workflow System
-- MySQL 8.0+ Database Schema
-- =============================================================================

CREATE DATABASE IF NOT EXISTS workflowx_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE workflowx_db;

-- Drop tables in reverse dependency order for clean re-initialization
DROP TABLE IF EXISTS leave_approvals;
DROP TABLE IF EXISTS leave_balances;
DROP TABLE IF EXISTS leave_requests;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;

-- -----------------------------------------------------------------------------
-- 1. departments
-- Stores organizational departments.
-- -----------------------------------------------------------------------------
CREATE TABLE departments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  department_name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_departments_name (department_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. employees
-- Stores all system users (admin, manager, employee) with department and
-- self-referencing reporting hierarchy (manager_id -> employees.id).
--
-- ON DELETE behavior:
-- - department_id: RESTRICT prevents deleting a department that still has employees.
-- - manager_id: SET NULL clears direct-report link if a manager without history is removed.
-- -----------------------------------------------------------------------------
CREATE TABLE employees (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'manager', 'employee') NOT NULL DEFAULT 'employee',
  department_id INT UNSIGNED NULL,
  manager_id INT UNSIGNED NULL,
  phone VARCHAR(30) NULL,
  designation VARCHAR(120) NOT NULL,
  joining_date DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_employees_email (email),
  KEY idx_employees_role (role),
  KEY idx_employees_department (department_id),
  KEY idx_employees_manager (manager_id),
  CONSTRAINT fk_employees_department
    FOREIGN KEY (department_id) REFERENCES departments (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_employees_manager
    FOREIGN KEY (manager_id) REFERENCES employees (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
CREATE TRIGGER trg_employees_no_self_manager_ins
BEFORE INSERT ON employees
FOR EACH ROW
BEGIN
  IF NEW.manager_id IS NOT NULL AND NEW.manager_id = NEW.id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'An employee cannot be assigned as their own manager.';
  END IF;
END$$

CREATE TRIGGER trg_employees_no_self_manager_upd
BEFORE UPDATE ON employees
FOR EACH ROW
BEGIN
  IF NEW.manager_id IS NOT NULL AND NEW.manager_id = NEW.id THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'An employee cannot be assigned as their own manager.';
  END IF;
END$$
DELIMITER ;

-- -----------------------------------------------------------------------------
-- 3. leave_requests
-- Stores employee leave applications and lifecycle state.
-- ON DELETE RESTRICT preserves leave records for audit integrity.
-- -----------------------------------------------------------------------------
CREATE TABLE leave_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  employee_id INT UNSIGNED NOT NULL,
  leave_type ENUM('annual', 'sick', 'casual') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INT UNSIGNED NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_leave_requests_employee_status (employee_id, status),
  KEY idx_leave_requests_status_created (status, created_at),
  KEY idx_leave_requests_dates (start_date, end_date),
  CONSTRAINT fk_leave_requests_employee
    FOREIGN KEY (employee_id) REFERENCES employees (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT chk_leave_dates
    CHECK (end_date >= start_date),
  CONSTRAINT chk_leave_total_days
    CHECK (total_days > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. leave_balances
-- Tracks allocated and consumed leave days per employee and leave type.
-- Unique constraint (employee_id, leave_type) guarantees one balance row per type.
-- -----------------------------------------------------------------------------
CREATE TABLE leave_balances (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  employee_id INT UNSIGNED NOT NULL,
  leave_type ENUM('annual', 'sick', 'casual') NOT NULL,
  total_days INT UNSIGNED NOT NULL DEFAULT 0,
  used_days INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_leave_balances_emp_type (employee_id, leave_type),
  CONSTRAINT fk_leave_balances_employee
    FOREIGN KEY (employee_id) REFERENCES employees (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT chk_leave_balances_used_le_total
    CHECK (used_days <= total_days)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. leave_approvals
-- Immutable audit log of manager/admin approval or rejection decisions.
--
-- Integrity rules:
-- - uq_leave_approvals_request prevents duplicate decisions for the same request.
-- - ON DELETE RESTRICT on both foreign keys ensures deleting an employee or
--   request cannot silently destroy approval audit history.
-- -----------------------------------------------------------------------------
CREATE TABLE leave_approvals (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  leave_request_id INT UNSIGNED NOT NULL,
  manager_id INT UNSIGNED NOT NULL,
  decision ENUM('approved', 'rejected') NOT NULL,
  remarks TEXT NULL,
  decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_leave_approvals_request (leave_request_id),
  KEY idx_leave_approvals_manager (manager_id),
  KEY idx_leave_approvals_decided_at (decided_at),
  CONSTRAINT fk_leave_approvals_request
    FOREIGN KEY (leave_request_id) REFERENCES leave_requests (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_leave_approvals_manager
    FOREIGN KEY (manager_id) REFERENCES employees (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

