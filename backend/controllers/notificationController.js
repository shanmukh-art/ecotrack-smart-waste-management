const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');

// GET /api/notifications
const getNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'createdAt', ['createdAt']);

  const filter = { userId: req.user._id };
  if (req.query.isRead !== undefined && req.query.isRead !== '') {
    filter.isRead = req.query.isRead === 'true';
  }
  if (req.query.type) {
    filter.type = req.query.type;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('requestId', 'requestId status wasteCategory area')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);

  return paginatedResponse(res, notifications, total, page, limit, { unreadCount });
});

// PUT /api/notifications/:id/read
const markNotificationAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) {
    throw new AppError('Notification not found.', 404);
  }

  if (String(notification.userId) !== String(req.user._id)) {
    throw new AppError('You cannot modify another user\'s notification.', 403);
  }

  notification.isRead = true;
  await notification.save();

  res.status(200).json({
    success: true,
    message: 'Notification marked as read.',
    data: notification,
  });
});

// PUT /api/notifications/read-all
const markAllNotificationsAsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );

  res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
    modifiedCount: result.modifiedCount,
  });
});

module.exports = {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
};
