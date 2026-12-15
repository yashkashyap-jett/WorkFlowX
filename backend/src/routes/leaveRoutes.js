const express = require('express');
const leaveController = require('../controllers/leaveController');
const authenticate = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  leaveIdParam,
  createLeaveValidator,
  decisionRemarksValidator,
  listLeavesValidator,
} = require('../validators/leaveValidator');

const router = express.Router();

router.use(authenticate);

router.post('/', createLeaveValidator, validateRequest, leaveController.submitLeave);
router.get(
  '/my-requests',
  listLeavesValidator,
  validateRequest,
  leaveController.getMyLeaves
);
router.get(
  '/',
  authorizeRoles('admin', 'manager'),
  listLeavesValidator,
  validateRequest,
  leaveController.getLeaves
);
router.get('/:id', leaveIdParam, validateRequest, leaveController.getLeaveById);
router.patch(
  '/:id/approve',
  authorizeRoles('manager', 'admin'),
  decisionRemarksValidator,
  validateRequest,
  leaveController.approveLeave
);
router.patch(
  '/:id/reject',
  authorizeRoles('manager', 'admin'),
  decisionRemarksValidator,
  validateRequest,
  leaveController.rejectLeave
);
router.patch(
  '/:id/cancel',
  leaveIdParam,
  validateRequest,
  leaveController.cancelLeave
);

module.exports = router;

