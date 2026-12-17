const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { SYNTHETIC_PLACEHOLDER_HASH } = require('../models/User');
const Worker = require('../models/Worker');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateNextId } = require('../utils/idGenerator');
const { uploadImage } = require('../config/cloudinary');

const signToken = (user) =>
  jwt.sign(
    { id: user._id, userId: user.userId, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, address, area } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409);
  }

  const userId = await generateNextId(User, 'userId', 'USR', 4);

  const user = await User.create({
    userId,
    name,
    email: email.toLowerCase(),
    password,
    phone: phone || '',
    address: address || '',
    area: area || 'Labbipet',
    role: 'CITIZEN',
    isActive: true,
    isPlaceholderPassword: false,
  });

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: 'Citizen account registered successfully.',
    token,
    user: user.toJSON(),
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+password +isPlaceholderPassword'
  );

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  if (user.isPlaceholderPassword || user.password === SYNTHETIC_PLACEHOLDER_HASH) {
    throw new AppError(
      'This synthetic dataset account has a placeholder password and cannot be used to log in directly. Run demo seeding in development or register a new account.',
      401
    );
  }

  if (!user.isActive) {
    throw new AppError('Your account is deactivated. Please contact an administrator.', 403);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  let workerProfile = null;
  if (user.role === 'WORKER') {
    workerProfile = await Worker.findOne({ userId: user._id }).lean();
  }

  const token = signToken(user);

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    token,
    user: {
      ...user.toJSON(),
      workerProfile,
    },
  });
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
  let workerProfile = null;
  if (req.user.role === 'WORKER') {
    workerProfile = await Worker.findOne({ userId: req.user._id }).lean();
  }

  res.status(200).json({
    success: true,
    user: {
      ...req.user.toJSON(),
      workerProfile,
    },
  });
});

// PUT /api/auth/profile
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, address, area, currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password +isPlaceholderPassword');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (address !== undefined) user.address = address;
  if (area !== undefined) user.area = area;

  if (req.file) {
    user.profileImage = await uploadImage(req.file, 'ecotrack/profiles');
  } else if (req.body.profileImage !== undefined) {
    user.profileImage = req.body.profileImage;
  }

  if (newPassword) {
    if (!currentPassword) {
      throw new AppError('Current password is required to set a new password.', 400);
    }
    const validCurrent = await user.comparePassword(currentPassword);
    if (!validCurrent) {
      throw new AppError('Current password is incorrect.', 401);
    }
    user.password = newPassword;
  }

  await user.save();

  if (user.role === 'WORKER' && phone !== undefined) {
    await Worker.updateOne({ userId: user._id }, { $set: { contactNumber: phone } });
  }

  let workerProfile = null;
  if (user.role === 'WORKER') {
    workerProfile = await Worker.findOne({ userId: user._id }).lean();
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: {
      ...user.toJSON(),
      workerProfile,
    },
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
};
