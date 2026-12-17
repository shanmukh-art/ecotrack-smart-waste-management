const express = require('express');
const { body, param } = require('express-validator');
const {
  createBin,
  getBins,
  getBinById,
  updateBin,
  deleteBin,
  triggerSimulation,
} = require('../controllers/binController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { WASTE_CATEGORIES } = require('../models/WasteRequest');

const router = express.Router();

router.use(protect);

router.post('/simulate', authorize('ADMIN'), triggerSimulation);

router.post(
  '/',
  authorize('ADMIN'),
  [
    body('locationName').trim().notEmpty().withMessage('Location name is required.'),
    body('area').trim().notEmpty().withMessage('Area is required.'),
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required.'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required.'),
    body('capacity').isFloat({ min: 10 }).withMessage('Capacity must be at least 10 kg.'),
    body('currentFillPercentage')
      .optional()
      .isFloat({ min: 0, max: 100 })
      .withMessage('Fill percentage must be between 0 and 100.'),
    body('wasteCategory').optional().isIn(WASTE_CATEGORIES),
  ],
  validate,
  createBin
);

router.get('/', getBins);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid bin ID.')],
  validate,
  getBinById
);

router.put(
  '/:id',
  authorize('ADMIN', 'WORKER'),
  [
    param('id').isMongoId().withMessage('Invalid bin ID.'),
    body('latitude').optional().isFloat({ min: -90, max: 90 }),
    body('longitude').optional().isFloat({ min: -180, max: 180 }),
    body('capacity').optional().isFloat({ min: 10 }),
    body('currentFillPercentage').optional().isFloat({ min: 0, max: 100 }),
    body('wasteCategory').optional().isIn(WASTE_CATEGORIES),
    body('emptyBin').optional().isBoolean(),
  ],
  validate,
  updateBin
);

router.delete(
  '/:id',
  authorize('ADMIN'),
  [param('id').isMongoId().withMessage('Invalid bin ID.')],
  validate,
  deleteBin
);

module.exports = router;
