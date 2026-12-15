const express = require('express');
const employeeController = require('../controllers/employeeController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  employeeIdParam,
  listEmployeesValidator,
  createEmployeeValidator,
  updateEmployeeValidator,
} = require('../validators/employeeValidator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles('admin', 'manager'),
  listEmployeesValidator,
  validateRequest,
  employeeController.getEmployees
);
router.get(
  '/:id',
  employeeIdParam,
  validateRequest,
  employeeController.getEmployeeById
);
router.post(
  '/',
  authorizeRoles('admin'),
  createEmployeeValidator,
  validateRequest,
  employeeController.createEmployee
);
router.put(
  '/:id',
  authorizeRoles('admin'),
  updateEmployeeValidator,
  validateRequest,
  employeeController.updateEmployee
);
router.delete(
  '/:id',
  authorizeRoles('admin'),
  employeeIdParam,
  validateRequest,
  employeeController.deleteEmployee
);

module.exports = router;

