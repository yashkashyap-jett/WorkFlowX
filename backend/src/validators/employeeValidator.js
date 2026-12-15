const { body, param, query } = require('express-validator');

const VALID_ROLES = ['admin', 'manager', 'employee'];

const employeeIdParam = [
  param('id').isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
];

const listEmployeesValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100.'),
  query('departmentId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Valid departmentId is required.'),
  query('role').optional({ values: 'falsy' }).isIn(VALID_ROLES).withMessage('Invalid role filter.'),
];

const createEmployeeValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Employee name is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Name must be between 2 and 120 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Valid email address is required.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long.'),
  body('role')
    .optional()
    .isIn(VALID_ROLES)
    .withMessage('Role must be admin, manager, or employee.'),
  body('department_id')
    .optional({ nullable: true, values: 'falsy' })
    .isInt({ min: 1 })
    .withMessage('Valid department_id is required.'),
  body('manager_id')
    .optional({ nullable: true, values: 'falsy' })
    .isInt({ min: 1 })
    .withMessage('Valid manager_id is required.'),
  body('phone')
    .optional({ nullable: true, values: 'falsy' })
    .trim()
    .isLength({ max: 30 })
    .withMessage('Phone number cannot exceed 30 characters.'),
  body('designation')
    .trim()
    .notEmpty()
    .withMessage('Designation is required.')
    .isLength({ max: 120 })
    .withMessage('Designation cannot exceed 120 characters.'),
  body('joining_date')
    .notEmpty()
    .withMessage('Joining date is required.')
    .isISO8601({ strict: true })
    .withMessage('Joining date must be in YYYY-MM-DD format.'),
];

const updateEmployeeValidator = [
  ...employeeIdParam,
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Name cannot be empty.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Name must be between 2 and 120 characters.'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Valid email address is required.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .optional({ values: 'falsy' })
    .isString()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long.'),
  body('role')
    .optional()
    .isIn(VALID_ROLES)
    .withMessage('Role must be admin, manager, or employee.'),
  body('department_id')
    .optional({ nullable: true, values: 'falsy' })
    .isInt({ min: 1 })
    .withMessage('Valid department_id is required.'),
  body('manager_id')
    .optional({ nullable: true, values: 'falsy' })
    .isInt({ min: 1 })
    .withMessage('Valid manager_id is required.'),
  body('phone')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 30 })
    .withMessage('Phone number cannot exceed 30 characters.'),
  body('designation')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Designation cannot be empty.')
    .isLength({ max: 120 })
    .withMessage('Designation cannot exceed 120 characters.'),
  body('joining_date')
    .optional()
    .isISO8601({ strict: true })
    .withMessage('Joining date must be in YYYY-MM-DD format.'),
];

module.exports = {
  employeeIdParam,
  listEmployeesValidator,
  createEmployeeValidator,
  updateEmployeeValidator,
};

