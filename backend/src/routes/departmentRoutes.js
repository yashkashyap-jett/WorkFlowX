const express = require('express');
const departmentController = require('../controllers/departmentController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  departmentIdParam,
  createDepartmentValidator,
  updateDepartmentValidator,
} = require('../validators/departmentValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', departmentController.getDepartments);
router.post(
  '/',
  authorizeRoles('admin'),
  createDepartmentValidator,
  validateRequest,
  departmentController.createDepartment
);
router.put(
  '/:id',
  authorizeRoles('admin'),
  updateDepartmentValidator,
  validateRequest,
  departmentController.updateDepartment
);
router.delete(
  '/:id',
  authorizeRoles('admin'),
  departmentIdParam,
  validateRequest,
  departmentController.deleteDepartment
);

module.exports = router;

