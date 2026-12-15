const { body, param } = require('express-validator');

const departmentIdParam = [
  param('id').isInt({ min: 1 }).withMessage('Valid department ID is required.'),
];

const createDepartmentValidator = [
  body('department_name')
    .trim()
    .notEmpty()
    .withMessage('Department name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Department name must be between 2 and 100 characters.'),
  body('description')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters.'),
];

const updateDepartmentValidator = [
  ...departmentIdParam,
  ...createDepartmentValidator,
];

module.exports = {
  departmentIdParam,
  createDepartmentValidator,
  updateDepartmentValidator,
};

