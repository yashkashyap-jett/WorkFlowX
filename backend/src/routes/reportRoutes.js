const express = require('express');
const reportController = require('../controllers/reportController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

const router = express.Router();

router.use(authenticate);

router.get(
  '/department-summary',
  authorizeRoles('admin', 'manager'),
  reportController.getDepartmentSummary
);
router.get(
  '/leave-summary',
  authorizeRoles('admin', 'manager'),
  reportController.getLeaveSummary
);

module.exports = router;

