const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Worker = require('../models/Worker');

/**
 * Development-only seed script.
 * Replaces synthetic CSV placeholder hashes on selected demo accounts with
 * real bcrypt hashes (or creates demo accounts if DB is empty) so evaluators
 * can log in as Admin, Worker, and Citizen without compromising CSV integrity.
 */
const seedDemoAccounts = async ({ logger = console } = {}) => {
  if (env.nodeEnv === 'production') {
    throw new Error('seed:demo is strictly forbidden in production.');
  }

  const demoPassword = env.demoAccountPassword;
  const hashedPassword = await bcrypt.hash(demoPassword, 10);

  const demoProfiles = [
    {
      email: 'admin@ecotrack.example.com',
      fallbackUserId: 'USR0001',
      name: 'EcoTrack Administrator',
      role: 'ADMIN',
      phone: '+91-XXXXXXXX01',
      address: '190, Labbipet, Vijayawada',
      area: 'Labbipet',
    },
    {
      email: 'usr0002@example.com',
      fallbackUserId: 'USR0002',
      name: 'Priya Kumar',
      role: 'WORKER',
      phone: '+91-XXXXXXXX02',
      address: '174, Moghalrajpuram, Vijayawada',
      area: 'Moghalrajpuram',
    },
    {
      email: 'usr0042@example.com',
      fallbackUserId: 'USR0042',
      name: 'Ananya Rao',
      role: 'CITIZEN',
      phone: '+91-XXXXXXXX42',
      address: '58, Poranki, Vijayawada',
      area: 'Poranki',
    },
  ];

  const results = [];

  for (const profile of demoProfiles) {
    let user = await User.findOne({ email: profile.email }).select('+password +isPlaceholderPassword');
    if (user) {
      user.password = hashedPassword;
      user.isPlaceholderPassword = false;
      user.isActive = true;
      await user.save();
      results.push({ email: user.email, role: user.role, action: 'updated_demo_password' });
    } else {
      user = await User.create({
        userId: profile.fallbackUserId,
        name: profile.name,
        email: profile.email,
        password: hashedPassword,
        isPlaceholderPassword: false,
        role: profile.role,
        phone: profile.phone,
        address: profile.address,
        area: profile.area,
        isActive: true,
      });

      if (profile.role === 'WORKER') {
        const existingWorker = await Worker.findOne({ userId: user._id });
        if (!existingWorker) {
          await Worker.create({
            workerId: 'WRK0001',
            userId: user._id,
            employeeCode: 'EMP-0001',
            assignedArea: profile.area,
            vehicleNumber: 'APXX-6934',
            vehicleType: 'Three-wheeler',
            availability: 'Available',
            dailyCapacityKg: 200,
            contactNumber: profile.phone,
          });
        }
      }
      results.push({ email: user.email, role: user.role, action: 'created_demo_user' });
    }
  }

  if (logger && typeof logger.log === 'function') {
    logger.log('=== Development Demo Accounts Ready ===');
    logger.log(`Password for all demo accounts: ${demoPassword}`);
    logger.log(JSON.stringify(results, null, 2));
  }

  return results;
};

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await seedDemoAccounts({ logger: console });
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('Demo seed failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { seedDemoAccounts };
