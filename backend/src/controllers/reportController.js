const reportService = require('../services/reportService');
const { sendSuccess } = require('../utils/response');

async function getDepartmentSummary(req, res, next) {
  try {
    const summary = await reportService.getDepartmentSummary(req.user);
    return sendSuccess(res, {
      message: 'Department summary report retrieved successfully.',
      data: { departments: summary },
    });
  } catch (error) {
    return next(error);
  }
}

async function getLeaveSummary(req, res, next) {
  try {
    const summary = await reportService.getLeaveSummary(req.user, req.query);
    return sendSuccess(res, {
      message: 'Leave summary report retrieved successfully.',
      data: summary,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDepartmentSummary,
  getLeaveSummary,
};

