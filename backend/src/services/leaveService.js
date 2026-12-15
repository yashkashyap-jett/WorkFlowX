const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { getTodayIsoDate, calculateInclusiveDays } = require('../utils/dateUtils');
const leaveRequestModel = require('../models/leaveRequestModel');
const leaveBalanceModel = require('../models/leaveBalanceModel');
const leaveApprovalModel = require('../models/leaveApprovalModel');

async function submitLeaveRequest(currentUser, { leave_type, start_date, end_date, reason }) {
  const today = getTodayIsoDate();
  if (start_date < today) {
    throw new AppError('Start date cannot be earlier than today.', 400);
  }

  const totalDays = calculateInclusiveDays(start_date, end_date);

  if (!currentUser.manager_id) {
    throw new AppError(
      'No reporting manager is assigned to your profile. Please contact an administrator.',
      400
    );
  }

  const createdId = await withTransaction(async (connection) => {
    const balance = await leaveBalanceModel.findByEmployeeAndType(
      currentUser.id,
      leave_type,
      connection,
      true
    );

    if (!balance) {
      throw new AppError(`Leave balance is not configured for ${leave_type} leave.`, 400);
    }

    const availableDays = Number(balance.total_days) - Number(balance.used_days);
    if (availableDays < totalDays) {
      throw new AppError(
        `Insufficient ${leave_type} leave balance. Available: ${availableDays} day(s), Requested: ${totalDays} day(s).`,
        400
      );
    }

    const overlapping = await leaveRequestModel.findOverlappingActive(
      currentUser.id,
      start_date,
      end_date,
      connection
    );
    if (overlapping) {
      throw new AppError(
        `Overlapping active leave request exists (${overlapping.start_date} to ${overlapping.end_date}, status: ${overlapping.status}).`,
        409
      );
    }

    return leaveRequestModel.create(
      {
        employee_id: currentUser.id,
        leave_type,
        start_date,
        end_date,
        total_days: totalDays,
        reason,
      },
      connection
    );
  });

  return leaveRequestModel.findById(createdId);
}

async function getMyLeaveRequests(currentUser, filters) {
  const result = await leaveRequestModel.findAll({
    employeeId: currentUser.id,
    status: filters.status || '',
    leaveType: filters.leaveType || '',
    startDate: filters.startDate || '',
    endDate: filters.endDate || '',
    page: filters.page || 1,
    limit: filters.limit || 10,
  });

  const balances = await leaveBalanceModel.findByEmployeeId(currentUser.id);
  return {
    ...result,
    balances,
  };
}

async function listLeaveRequests(currentUser, filters) {
  const effectiveFilters = {
    departmentId: filters.departmentId ? Number(filters.departmentId) : null,
    status: filters.status || '',
    leaveType: filters.leaveType || '',
    startDate: filters.startDate || '',
    endDate: filters.endDate || '',
    search: filters.search || '',
    page: filters.page || 1,
    limit: filters.limit || 10,
  };

  if (currentUser.role === 'manager') {
    effectiveFilters.managerId = currentUser.id;
  } else if (currentUser.role !== 'admin') {
    throw new AppError('Forbidden: insufficient role permissions.', 403);
  }

  return leaveRequestModel.findAll(effectiveFilters);
}

async function getLeaveRequestById(currentUser, leaveId) {
  const leaveRequest = await leaveRequestModel.findById(Number(leaveId));
  if (!leaveRequest) {
    throw new AppError('Leave request not found.', 404);
  }

  if (currentUser.role === 'employee' && leaveRequest.employee_id !== currentUser.id) {
    throw new AppError('Forbidden: you can only view your own leave requests.', 403);
  }

  if (
    currentUser.role === 'manager' &&
    leaveRequest.employee_id !== currentUser.id &&
    leaveRequest.manager_id !== currentUser.id
  ) {
    throw new AppError(
      'Forbidden: you can only view leave requests belonging to your assigned team.',
      403
    );
  }

  return leaveRequest;
}

async function approveLeaveRequest(currentUser, leaveId, remarks = null) {
  if (!['manager', 'admin'].includes(currentUser.role)) {
    throw new AppError('Forbidden: only authorized managers or admins can approve leave requests.', 403);
  }

  const numericId = Number(leaveId);

  await withTransaction(async (connection) => {
    const leaveRequest = await leaveRequestModel.findById(numericId, connection, true);
    if (!leaveRequest) {
      throw new AppError('Leave request not found.', 404);
    }

    if (leaveRequest.employee_id === currentUser.id) {
      throw new AppError('Forbidden: you cannot approve your own leave request.', 403);
    }

    if (currentUser.role === 'manager' && leaveRequest.manager_id !== currentUser.id) {
      throw new AppError(
        'Forbidden: you can only approve leave requests assigned to you.',
        403
      );
    }

    if (leaveRequest.status !== 'pending') {
      throw new AppError(
        `Only pending leave requests can be approved. Current status: ${leaveRequest.status}.`,
        409
      );
    }

    const existingApproval = await leaveApprovalModel.findByLeaveRequestId(numericId, connection);
    if (existingApproval) {
      throw new AppError('Duplicate approval blocked: a decision already exists for this request.', 409);
    }

    const balance = await leaveBalanceModel.findByEmployeeAndType(
      leaveRequest.employee_id,
      leaveRequest.leave_type,
      connection,
      true
    );

    const availableDays = balance ? Number(balance.total_days) - Number(balance.used_days) : 0;
    if (!balance || availableDays < Number(leaveRequest.total_days)) {
      throw new AppError(
        `Insufficient leave balance during approval. Available: ${availableDays} day(s), Required: ${leaveRequest.total_days} day(s).`,
        400
      );
    }

    const updatedBalanceRows = await leaveBalanceModel.incrementUsedDays(
      leaveRequest.employee_id,
      leaveRequest.leave_type,
      Number(leaveRequest.total_days),
      connection
    );
    if (updatedBalanceRows !== 1) {
      throw new AppError('Leave balance deduction failed due to concurrent update.', 409);
    }

    await leaveRequestModel.updateStatus(numericId, 'approved', connection);

    await leaveApprovalModel.create(
      {
        leave_request_id: numericId,
        manager_id: currentUser.id,
        decision: 'approved',
        remarks: remarks || null,
      },
      connection
    );
  });

  return leaveRequestModel.findById(numericId);
}

async function rejectLeaveRequest(currentUser, leaveId, remarks = null) {
  if (!['manager', 'admin'].includes(currentUser.role)) {
    throw new AppError('Forbidden: only authorized managers or admins can reject leave requests.', 403);
  }

  const numericId = Number(leaveId);

  await withTransaction(async (connection) => {
    const leaveRequest = await leaveRequestModel.findById(numericId, connection, true);
    if (!leaveRequest) {
      throw new AppError('Leave request not found.', 404);
    }

    if (leaveRequest.employee_id === currentUser.id) {
      throw new AppError('Forbidden: you cannot reject your own leave request.', 403);
    }

    if (currentUser.role === 'manager' && leaveRequest.manager_id !== currentUser.id) {
      throw new AppError(
        'Forbidden: you can only reject leave requests assigned to you.',
        403
      );
    }

    if (leaveRequest.status !== 'pending') {
      throw new AppError(
        `Only pending leave requests can be rejected. Current status: ${leaveRequest.status}.`,
        409
      );
    }

    const existingApproval = await leaveApprovalModel.findByLeaveRequestId(numericId, connection);
    if (existingApproval) {
      throw new AppError('Duplicate decision blocked: this request has already been processed.', 409);
    }

    await leaveRequestModel.updateStatus(numericId, 'rejected', connection);

    await leaveApprovalModel.create(
      {
        leave_request_id: numericId,
        manager_id: currentUser.id,
        decision: 'rejected',
        remarks: remarks || null,
      },
      connection
    );
  });

  return leaveRequestModel.findById(numericId);
}

async function cancelLeaveRequest(currentUser, leaveId) {
  const numericId = Number(leaveId);

  await withTransaction(async (connection) => {
    const leaveRequest = await leaveRequestModel.findById(numericId, connection, true);
    if (!leaveRequest) {
      throw new AppError('Leave request not found.', 404);
    }

    if (leaveRequest.employee_id !== currentUser.id) {
      throw new AppError('Forbidden: you can only cancel your own leave requests.', 403);
    }

    if (leaveRequest.status !== 'pending') {
      throw new AppError(
        `Only pending leave requests can be cancelled. Current status: ${leaveRequest.status}.`,
        409
      );
    }

    await leaveRequestModel.updateStatus(numericId, 'cancelled', connection);
  });

  return leaveRequestModel.findById(numericId);
}

module.exports = {
  submitLeaveRequest,
  getMyLeaveRequests,
  listLeaveRequests,
  getLeaveRequestById,
  approveLeaveRequest,
  rejectLeaveRequest,
  cancelLeaveRequest,
};

