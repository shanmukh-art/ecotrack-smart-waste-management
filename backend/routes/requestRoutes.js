const express = require('express');
const { body, param } = require('express-validator');
const {
  createRequest,
  getRequests,
  getRequestById,
  updateRequest,
  updateRequestStatus,
  deleteRequest,
} = require('../controllers/requestController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const { WASTE_CATEGORIES, REQUEST_PRIORITIES, REQUEST_STATUSES } = require('../models/WasteRequest');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorize('CITIZEN', 'ADMIN'),
  upload.single('image'),
  [
    body('wasteCategory')
      .isIn(WASTE_CATEGORIES)
      .withMessage(`Waste category must be one of: ${WASTE_CATEGORIES.join(', ')}`),
    body('description')
      .trim()
      .isLength({ min: 5, max: 1000 })
      .withMessage('Description must be between 5 and 1000 characters.'),
    body('address').trim().notEmpty().withMessage('Pickup address is required.'),
    body('area').trim().notEmpty().withMessage('Area is required.'),
    body('latitude')
      .isFloat({ min: -90, max: 90 })
      .withMessage('Latitude must be between -90 and 90.'),
    body('longitude')
      .isFloat({ min: -180, max: 180 })
      .withMessage('Longitude must be between -180 and 180.'),
    body('priority').optional().isIn(REQUEST_PRIORITIES),
    body('locationSource').optional().isIn(['Live GPS', 'Map Click', 'Area Preset', 'Manual']),
    body('gpsAccuracyMeters').optional().isFloat({ min: 0 }),
    body('gpsPinnedAt').optional().isISO8601().withMessage('GPS pinned timestamp must be a valid ISO 8601 date.'),
  ],
  validate,
  createRequest
);

router.get('/', getRequests);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid request ID.')],
  validate,
  getRequestById
);

router.put(
  '/:id',
  authorize('CITIZEN', 'ADMIN'),
  upload.single('image'),
  [
    param('id').isMongoId().withMessage('Invalid request ID.'),
    body('wasteCategory').optional().isIn(WASTE_CATEGORIES),
    body('priority').optional().isIn(REQUEST_PRIORITIES),
    body('latitude').optional().isFloat({ min: -90, max: 90 }),
    body('longitude').optional().isFloat({ min: -180, max: 180 }),
  ],
  validate,
  updateRequest
);

router.put(
  '/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid request ID.'),
    body('status').isIn(REQUEST_STATUSES).withMessage('Invalid request status.'),
    body('rejectionReason').optional().trim().isLength({ max: 300 }),
  ],
  validate,
  updateRequestStatus
);

router.delete(
  '/:id',
  authorize('CITIZEN', 'ADMIN'),
  [param('id').isMongoId().withMessage('Invalid request ID.')],
  validate,
  deleteRequest
);

module.exports = router;
