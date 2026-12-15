const reportModel = require('../models/reportModel');

async function getAdminDashboard() {
  return reportModel.getAdminDashboardStats();
}

async function getManagerDashboard(managerId) {
  return reportModel.getManagerDashboardStats(managerId);
}

async function getEmployeeDashboard(employee) {
  const stats = await reportModel.getEmployeeDashboardStats(employee.id);
  return {
    profile: employee,
    ...stats,
  };
}

module.exports = {
  getAdminDashboard,
  getManagerDashboard,
  getEmployeeDashboard,
};

