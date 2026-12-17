const express = require('express');
const { param } = require('express-validator');
const {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', getNotifications);
router.put('/read-all', markAllNotificationsAsRead);
router.put(
  '/:id/read',
  [param('id').isMongoId().withMessage('Invalid notification ID.')],
  validate,
  markNotificationAsRead
);

module.exports = router;
