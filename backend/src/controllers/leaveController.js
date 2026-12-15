const leaveService = require('../services/leaveService');
const { sendSuccess } = require('../utils/response');

async function submitLeave(req, res, next) {
  try {
    const leaveRequest = await leaveService.submitLeaveRequest(req.user, req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Leave request submitted successfully.',
      data: { leaveRequest },
    });
  } catch (error) {
    return next(error);
  }
}

async function getMyLeaves(req, res, next) {
  try {
    const result = await leaveService.getMyLeaveRequests(req.user, req.query);
    return sendSuccess(res, {
      message: 'Personal leave requests retrieved successfully.',
      data: {
        leaveRequests: result.items,
        balances: result.balances,
      },
      meta: { pagination: result.pagination },
    });
  } catch (error) {
    return next(error);
  }
}

async function getLeaves(req, res, next) {
  try {
    const result = await leaveService.listLeaveRequests(req.user, req.query);
    return sendSuccess(res, {
      message: 'Leave requests retrieved successfully.',
      data: { leaveRequests: result.items },
      meta: { pagination: result.pagination },
    });
  } catch (error) {
    return next(error);
  }
}

async function getLeaveById(req, res, next) {
  try {
    const leaveRequest = await leaveService.getLeaveRequestById(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Leave request retrieved successfully.',
      data: { leaveRequest },
    });
  } catch (error) {
    return next(error);
  }
}

async function approveLeave(req, res, next) {
  try {
    const leaveRequest = await leaveService.approveLeaveRequest(
      req.user,
      req.params.id,
      req.body.remarks
    );
    return sendSuccess(res, {
      message: 'Leave request approved successfully.',
      data: { leaveRequest },
    });
  } catch (error) {
    return next(error);
  }
}

async function rejectLeave(req, res, next) {
  try {
    const leaveRequest = await leaveService.rejectLeaveRequest(
      req.user,
      req.params.id,
      req.body.remarks
    );
    return sendSuccess(res, {
      message: 'Leave request rejected successfully.',
      data: { leaveRequest },
    });
  } catch (error) {
    return next(error);
  }
}

async function cancelLeave(req, res, next) {
  try {
    const leaveRequest = await leaveService.cancelLeaveRequest(req.user, req.params.id);
    return sendSuccess(res, {
      message: 'Leave request cancelled successfully.',
      data: { leaveRequest },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  submitLeave,
  getMyLeaves,
  getLeaves,
  getLeaveById,
  approveLeave,
  rejectLeave,
  cancelLeave,
};

