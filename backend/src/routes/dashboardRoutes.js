const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/admin', authorizeRoles('admin'), dashboardController.getAdminDashboard);
router.get(
  '/manager',
  authorizeRoles('manager', 'admin'),
  dashboardController.getManagerDashboard
);
router.get('/employee', dashboardController.getEmployeeDashboard);

module.exports = router;

