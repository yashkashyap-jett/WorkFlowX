const bcrypt = require('bcrypt');
const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const employeeModel = require('../models/employeeModel');
const departmentModel = require('../models/departmentModel');
const leaveBalanceModel = require('../models/leaveBalanceModel');

async function validateReferences({ departmentId, managerId, selfId = null }) {
  if (departmentId !== undefined && departmentId !== null && departmentId !== '') {
    const dept = await departmentModel.findById(Number(departmentId));
    if (!dept) {
      throw new AppError('Referenced department does not exist.', 400);
    }
  }

  if (managerId !== undefined && managerId !== null && managerId !== '') {
    const numericManagerId = Number(managerId);
    if (selfId && numericManagerId === Number(selfId)) {
      throw new AppError('An employee cannot be assigned as their own manager.', 400);
    }
    const manager = await employeeModel.findById(numericManagerId);
    if (!manager) {
      throw new AppError('Referenced manager does not exist.', 400);
    }
    if (!['manager', 'admin'].includes(manager.role)) {
      throw new AppError('Assigned manager must have a manager or admin role.', 400);
    }
  }
}

async function listEmployees(currentUser, filters) {
  const effectiveFilters = {
    search: filters.search || '',
    departmentId: filters.departmentId ? Number(filters.departmentId) : null,
    role: filters.role || '',
    page: filters.page || 1,
    limit: filters.limit || 10,
  };

  if (currentUser.role === 'manager') {
    effectiveFilters.managerId = currentUser.id;
  } else if (currentUser.role !== 'admin') {
    throw new AppError('Forbidden: insufficient role permissions.', 403);
  }

  return employeeModel.findAll(effectiveFilters);
}

async function getEmployeeById(currentUser, targetId) {
  const numericId = Number(targetId);
  const employee = await employeeModel.findById(numericId);
  if (!employee) {
    throw new AppError('Employee not found.', 404);
  }

  if (currentUser.role === 'employee' && currentUser.id !== numericId) {
    throw new AppError('Forbidden: you can only view your own profile.', 403);
  }

  if (
    currentUser.role === 'manager' &&
    currentUser.id !== numericId &&
    employee.manager_id !== currentUser.id
  ) {
    throw new AppError('Forbidden: you can only view your assigned team members.', 403);
  }

  const leaveBalances = await leaveBalanceModel.findByEmployeeId(numericId);
  return { ...employee, leave_balances: leaveBalances };
}

async function createEmployee(currentUser, payload) {
  if (currentUser.role !== 'admin') {
    throw new AppError('Forbidden: only administrators can create employees.', 403);
  }

  const existing = await employeeModel.findByEmail(payload.email);
  if (existing) {
    throw new AppError('An employee with this email address already exists.', 409);
  }

  const departmentId = payload.department_id ? Number(payload.department_id) : null;
  const managerId = payload.manager_id ? Number(payload.manager_id) : null;

  await validateReferences({ departmentId, managerId });

  const passwordHash = await bcrypt.hash(payload.password, 10);

  const createdId = await withTransaction(async (connection) => {
    const employeeId = await employeeModel.create(
      {
        name: payload.name,
        email: payload.email,
        password_hash: passwordHash,
        role: payload.role || 'employee',
        department_id: departmentId,
        manager_id: managerId,
        phone: payload.phone || null,
        designation: payload.designation,
        joining_date: payload.joining_date,
      },
      connection
    );
    await leaveBalanceModel.initializeForEmployee(employeeId, connection);
    return employeeId;
  });

  return employeeModel.findById(createdId);
}

async function updateEmployee(currentUser, targetId, payload) {
  if (currentUser.role !== 'admin') {
    throw new AppError('Forbidden: only administrators can update employees.', 403);
  }

  const numericId = Number(targetId);
  const current = await employeeModel.findById(numericId);
  if (!current) {
    throw new AppError('Employee not found.', 404);
  }

  if (payload.email && payload.email.toLowerCase() !== current.email.toLowerCase()) {
    const duplicate = await employeeModel.findByEmail(payload.email);
    if (duplicate && duplicate.id !== numericId) {
      throw new AppError('Another employee with this email address already exists.', 409);
    }
  }

  const departmentId = Object.prototype.hasOwnProperty.call(payload, 'department_id')
    ? payload.department_id
      ? Number(payload.department_id)
      : null
    : current.department_id;

  const managerId = Object.prototype.hasOwnProperty.call(payload, 'manager_id')
    ? payload.manager_id
      ? Number(payload.manager_id)
      : null
    : current.manager_id;

  await validateReferences({ departmentId, managerId, selfId: numericId });

  const updateFields = {};
  if (payload.name !== undefined) updateFields.name = payload.name;
  if (payload.email !== undefined) updateFields.email = payload.email;
  if (payload.role !== undefined) updateFields.role = payload.role;
  if (Object.prototype.hasOwnProperty.call(payload, 'department_id')) {
    updateFields.department_id = departmentId;
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'manager_id')) {
    updateFields.manager_id = managerId;
  }
  if (payload.phone !== undefined) updateFields.phone = payload.phone || null;
  if (payload.designation !== undefined) updateFields.designation = payload.designation;
  if (payload.joining_date !== undefined) updateFields.joining_date = payload.joining_date;
  if (payload.password) {
    updateFields.password_hash = await bcrypt.hash(payload.password, 10);
  }

  await employeeModel.update(numericId, updateFields);
  return employeeModel.findById(numericId);
}

async function deleteEmployee(currentUser, targetId) {
  if (currentUser.role !== 'admin') {
    throw new AppError('Forbidden: only administrators can delete employees.', 403);
  }

  const numericId = Number(targetId);
  if (currentUser.id === numericId) {
    throw new AppError('Administrators cannot delete their own account.', 400);
  }

  const current = await employeeModel.findById(numericId);
  if (!current) {
    throw new AppError('Employee not found.', 404);
  }

  const hasHistory = await employeeModel.hasAuditHistory(numericId);
  if (hasHistory) {
    throw new AppError(
      'Cannot delete employee with existing leave requests or approval history to preserve audit integrity.',
      409
    );
  }

  await employeeModel.remove(numericId);
  return { deletedId: numericId };
}

module.exports = {
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};

