const express = require('express');
const { body, param } = require('express-validator');
const {
  getWorkers,
  createWorker,
  getWorkerTasks,
  getWorkerById,
  updateWorker,
  updateWorkerLocation,
  getLiveFleet,
} = require('../controllers/workerController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

// Must come before /:id
router.get('/tasks', authorize('WORKER', 'ADMIN'), getWorkerTasks);
router.get('/live-fleet', authorize('ADMIN', 'WORKER', 'CITIZEN'), getLiveFleet);
router.put(
  '/location',
  authorize('WORKER', 'ADMIN'),
  [
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude required.'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude required.'),
    body('accuracyMeters').optional({ nullable: true }).isFloat({ min: 0 }),
    body('speedKmh').optional({ nullable: true }).isFloat({ min: 0 }),
  ],
  validate,
  updateWorkerLocation
);

router.get('/', authorize('ADMIN'), getWorkers);

router.post(
  '/',
  authorize('ADMIN'),
  [
    body('assignedArea').trim().notEmpty().withMessage('Assigned area is required.'),
    body('name').if(body('existingUserId').not().exists()).trim().isLength({ min: 2 }),
    body('email').if(body('existingUserId').not().exists()).isEmail(),
    body('password').if(body('existingUserId').not().exists()).isLength({ min: 6 }),
    body('vehicleType')
      .optional()
      .isIn(['Three-wheeler', 'Van', 'Truck', 'Compact', 'Other']),
    body('availability').optional().isIn(['Available', 'Busy', 'Off Duty']),
    body('dailyCapacityKg').optional().isFloat({ min: 1 }),
  ],
  validate,
  createWorker
);

router.get(
  '/:id',
  authorize('ADMIN', 'WORKER'),
  [param('id').isMongoId().withMessage('Invalid worker ID.')],
  validate,
  getWorkerById
);

router.put(
  '/:id',
  authorize('ADMIN', 'WORKER'),
  [
    param('id').isMongoId().withMessage('Invalid worker ID.'),
    body('availability').optional().isIn(['Available', 'Busy', 'Off Duty']),
    body('vehicleType')
      .optional()
      .isIn(['Three-wheeler', 'Van', 'Truck', 'Compact', 'Other']),
    body('dailyCapacityKg').optional().isFloat({ min: 1 }),
  ],
  validate,
  updateWorker
);

module.exports = router;
