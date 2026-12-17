const express = require('express');
const { body, param } = require('express-validator');
const { getUsers, getUserById, updateUser, deleteUser } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect, authorize('ADMIN'));

router.get('/', getUsers);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid user ID.')],
  validate,
  getUserById
);

router.put(
  '/:id',
  [
    param('id').isMongoId().withMessage('Invalid user ID.'),
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('role').optional().isIn(['ADMIN', 'CITIZEN', 'WORKER']),
    body('isActive').optional().isBoolean(),
  ],
  validate,
  updateUser
);

router.delete(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid user ID.')],
  validate,
  deleteUser
);

module.exports = router;
