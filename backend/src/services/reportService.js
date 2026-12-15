const reportModel = require('../models/reportModel');

async function getDepartmentSummary(currentUser) {
  const managerId = currentUser.role === 'manager' ? currentUser.id : null;
  return reportModel.getDepartmentSummaryReport(managerId);
}

async function getLeaveSummary(currentUser, filters = {}) {
  const managerId = currentUser.role === 'manager' ? currentUser.id : null;
  return reportModel.getLeaveSummaryReport({
    managerId,
    startDate: filters.startDate || '',
    endDate: filters.endDate || '',
  });
}

module.exports = {
  getDepartmentSummary,
  getLeaveSummary,
};

