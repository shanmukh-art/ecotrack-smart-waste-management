const User = require('../models/User');
const Worker = require('../models/Worker');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parsePagination, paginatedResponse } = require('../utils/pagination');

// GET /api/users (Admin)
const getUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'createdAt', [
    'createdAt',
    'name',
    'email',
    'role',
    'userId',
  ]);

  const filter = {};
  if (req.query.role) filter.role = String(req.query.role).toUpperCase();
  if (req.query.area) filter.area = req.query.area;
  if (req.query.isActive !== undefined && req.query.isActive !== '') {
    filter.isActive = req.query.isActive === 'true';
  }
  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { userId: regex }, { area: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return paginatedResponse(res, users, total, page, limit);
});

// GET /api/users/:id (Admin)
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  let workerProfile = null;
  if (user.role === 'WORKER') {
    workerProfile = await Worker.findOne({ userId: user._id }).lean();
  }

  res.status(200).json({
    success: true,
    data: {
      ...user.toJSON(),
      workerProfile,
    },
  });
});

// PUT /api/users/:id (Admin)
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const { name, phone, address, area, role, isActive } = req.body;

  if (
    isActive === false &&
    String(user._id) === String(req.user._id)
  ) {
    throw new AppError('Administrators cannot deactivate their own active account.', 400);
  }

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (address !== undefined) user.address = address;
  if (area !== undefined) user.area = area;
  if (role !== undefined) user.role = String(role).toUpperCase();
  if (isActive !== undefined) user.isActive = Boolean(isActive);

  await user.save();

  res.status(200).json({
    success: true,
    message: 'User updated successfully.',
    data: user.toJSON(),
  });
});

// DELETE /api/users/:id (Admin)
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (String(user._id) === String(req.user._id)) {
    throw new AppError('Administrators cannot delete their own account.', 400);
  }

  if (req.query.permanent === 'true') {
    await Worker.deleteOne({ userId: user._id });
    await User.deleteOne({ _id: user._id });
    return res.status(200).json({
      success: true,
      message: 'User permanently deleted.',
    });
  }

  user.isActive = false;
  await user.save();

  return res.status(200).json({
    success: true,
    message: 'User account deactivated.',
    data: user.toJSON(),
  });
});

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
};
