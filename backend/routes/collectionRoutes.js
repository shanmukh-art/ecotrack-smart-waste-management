const express = require('express');
const { body, param } = require('express-validator');
const {
  createCollection,
  getCollections,
  getCollectionById,
} = require('../controllers/collectionController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const { DISPOSAL_METHODS } = require('../models/Collection');

const router = express.Router();

router.use(protect);

router.post(
  '/',
  authorize('WORKER', 'ADMIN'),
  upload.single('completionImage'),
  [
    body('requestId').isMongoId().withMessage('Valid requestId is required.'),
    body('collectedWeight')
      .isFloat({ gt: 0 })
      .withMessage('Collected weight must be greater than 0 kg.'),
    body('binId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid binId.'),
    body('disposalMethod').optional().isIn(DISPOSAL_METHODS),
    body('remarks').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  createCollection
);

router.get('/', getCollections);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid collection ID.')],
  validate,
  getCollectionById
);

module.exports = router;
