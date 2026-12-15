const dashboardService = require('../services/dashboardService');
const { sendSuccess } = require('../utils/response');

async function getAdminDashboard(req, res, next) {
  try {
    const dashboard = await dashboardService.getAdminDashboard();
    return sendSuccess(res, {
      message: 'Admin dashboard retrieved successfully.',
      data: dashboard,
    });
  } catch (error) {
    return next(error);
  }
}

async function getManagerDashboard(req, res, next) {
  try {
    const dashboard = await dashboardService.getManagerDashboard(req.user.id);
    return sendSuccess(res, {
      message: 'Manager dashboard retrieved successfully.',
      data: dashboard,
    });
  } catch (error) {
    return next(error);
  }
}

async function getEmployeeDashboard(req, res, next) {
  try {
    const dashboard = await dashboardService.getEmployeeDashboard(req.user);
    return sendSuccess(res, {
      message: 'Employee dashboard retrieved successfully.',
      data: dashboard,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getAdminDashboard,
  getManagerDashboard,
  getEmployeeDashboard,
};

