const { body, param, query } = require('express-validator');

const VALID_LEAVE_TYPES = ['annual', 'sick', 'casual'];
const VALID_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];

const leaveIdParam = [
  param('id').isInt({ min: 1 }).withMessage('Valid leave request ID is required.'),
];

const createLeaveValidator = [
  body('leave_type')
    .trim()
    .notEmpty()
    .withMessage('Leave type is required.')
    .isIn(VALID_LEAVE_TYPES)
    .withMessage('Leave type must be annual, sick, or casual.'),
  body('start_date')
    .notEmpty()
    .withMessage('Start date is required.')
    .isISO8601({ strict: true })
    .withMessage('Start date must be in YYYY-MM-DD format.'),
  body('end_date')
    .notEmpty()
    .withMessage('End date is required.')
    .isISO8601({ strict: true })
    .withMessage('End date must be in YYYY-MM-DD format.'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Reason for leave is required.')
    .isLength({ min: 3, max: 1000 })
    .withMessage('Reason must be between 3 and 1000 characters.'),
];

const decisionRemarksValidator = [
  ...leaveIdParam,
  body('remarks')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 500 })
    .withMessage('Remarks cannot exceed 500 characters.'),
];

const listLeavesValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  query('status').optional({ values: 'falsy' }).isIn(VALID_STATUSES).withMessage('Invalid status filter.'),
  query('leaveType').optional({ values: 'falsy' }).isIn(VALID_LEAVE_TYPES).withMessage('Invalid leaveType filter.'),
  query('departmentId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Valid departmentId is required.'),
  query('startDate').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Invalid startDate filter.'),
  query('endDate').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Invalid endDate filter.'),
];

module.exports = {
  leaveIdParam,
  createLeaveValidator,
  decisionRemarksValidator,
  listLeavesValidator,
};

