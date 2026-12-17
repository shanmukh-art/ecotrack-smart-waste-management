const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Worker = require('../models/Worker');
const WasteBin = require('../models/WasteBin');
const WasteRequest = require('../models/WasteRequest');
const Assignment = require('../models/Assignment');
const Collection = require('../models/Collection');
const Notification = require('../models/Notification');

const resetDatabase = async ({ confirmed = false, logger = console } = {}) => {
  if (env.nodeEnv === 'production') {
    throw new Error('Database reset is strictly prohibited in production.');
  }

  if (!confirmed) {
    throw new Error(
      'Explicit confirmation required to reset database. Run: npm run seed:reset -- --confirm'
    );
  }

  const deleted = {
    notifications: (await Notification.deleteMany({})).deletedCount,
    collections: (await Collection.deleteMany({})).deletedCount,
    assignments: (await Assignment.deleteMany({})).deletedCount,
    wasteRequests: (await WasteRequest.deleteMany({})).deletedCount,
    wasteBins: (await WasteBin.deleteMany({})).deletedCount,
    workers: (await Worker.deleteMany({})).deletedCount,
    users: (await User.deleteMany({})).deletedCount,
  };

  if (logger && typeof logger.log === 'function') {
    logger.log('=== Database Reset Summary ===');
    logger.log(JSON.stringify(deleted, null, 2));
  }

  return deleted;
};

if (require.main === module) {
  (async () => {
    const hasConfirmFlag =
      process.argv.includes('--confirm') || process.env.RESET_CONFIRM === 'YES';

    try {
      await connectDB();
      await resetDatabase({ confirmed: hasConfirmFlag, logger: console });
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('Reset aborted:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { resetDatabase };
