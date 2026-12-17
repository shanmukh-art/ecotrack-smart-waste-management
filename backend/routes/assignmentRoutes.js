const express = require('express');
const { body, param } = require('express-validator');
const {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
} = require('../controllers/assignmentController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ASSIGNMENT_STATUSES } = require('../models/Assignment');

const router = express.Router();

router.use(protect, authorize('ADMIN', 'WORKER'));

router.post(
  '/',
  authorize('ADMIN'),
  [
    body('requestId').isMongoId().withMessage('Valid requestId is required.'),
    body('workerId').isMongoId().withMessage('Valid workerId is required.'),
    body('scheduledDate').isISO8601().withMessage('Valid scheduledDate is required.'),
    body('remarks').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  createAssignment
);

router.get('/', getAssignments);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid assignment ID.')],
  validate,
  getAssignmentById
);

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid assignment ID.'),
    body('status').optional().isIn(ASSIGNMENT_STATUSES),
    body('scheduledDate').optional().isISO8601(),
    body('remarks').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  updateAssignment
);

module.exports = router;
