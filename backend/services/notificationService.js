const Notification = require('../models/Notification');
const User = require('../models/User');
const { generateNextId } = require('../utils/idGenerator');

const createNotification = async ({ userId, requestId = null, title, message, type = 'Request' }, session = null) => {
  const notificationId = await generateNextId(Notification, 'notificationId', 'NTF', 5);
  const docs = await Notification.create(
    [
      {
        notificationId,
        userId,
        requestId,
        title,
        message,
        type,
        isRead: false,
        createdAt: new Date(),
      },
    ],
    session ? { session } : {}
  );
  return docs[0];
};

const notifyAdmins = async ({ requestId = null, title, message, type = 'Alert' }, session = null) => {
  const admins = await User.find({ role: 'ADMIN', isActive: true }).select('_id').lean();
  const created = [];
  for (const admin of admins) {
    const doc = await createNotification(
      { userId: admin._id, requestId, title, message, type },
      session
    );
    created.push(doc);
  }
  return created;
};

module.exports = {
  createNotification,
  notifyAdmins,
};
