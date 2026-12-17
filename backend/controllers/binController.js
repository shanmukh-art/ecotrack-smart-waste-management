const WasteBin = require('../models/WasteBin');
const { computeBinStatus } = require('../models/WasteBin');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateNextId } = require('../utils/idGenerator');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { notifyAdmins } = require('../services/notificationService');
const { simulateBinTick } = require('../services/binSimulationService');

// POST /api/bins (Admin)
const createBin = asyncHandler(async (req, res) => {
  const {
    locationName,
    area,
    address,
    latitude,
    longitude,
    capacity,
    currentFillPercentage,
    wasteCategory,
  } = req.body;

  const binId = await generateNextId(WasteBin, 'binId', 'BIN', 4);
  const binCode = await generateNextId(WasteBin, 'binCode', 'VJA-BIN-', 4);
  const fillPct = Number(currentFillPercentage ?? 0);

  const bin = await WasteBin.create({
    binId,
    binCode,
    locationName,
    area,
    address: address || locationName,
    latitude: Number(latitude),
    longitude: Number(longitude),
    capacity: Number(capacity),
    currentFillPercentage: fillPct,
    wasteCategory: wasteCategory || 'General',
    status: computeBinStatus(fillPct),
    lastUpdated: new Date(),
  });

  if (bin.status === 'Overflowing') {
    await notifyAdmins({
      title: `Smart Bin Overflowing: ${bin.binCode}`,
      message: `${bin.binCode} (${bin.area}) was registered at ${bin.currentFillPercentage}% fill capacity.`,
      type: 'Alert',
    });
  }

  res.status(201).json({
    success: true,
    message: 'Smart waste bin registered successfully.',
    data: bin,
  });
});

// GET /api/bins
const getBins = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'currentFillPercentage', [
    'currentFillPercentage',
    'binId',
    'area',
    'status',
    'lastUpdated',
  ]);

  const filter = {};
  if (req.query.area) filter.area = req.query.area;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.wasteCategory) filter.wasteCategory = req.query.wasteCategory;
  if (req.query.needingCollection === 'true') {
    filter.currentFillPercentage = { $gte: 70 };
  }

  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [
      { binId: regex },
      { binCode: regex },
      { locationName: regex },
      { area: regex },
    ];
  }

  const [bins, total] = await Promise.all([
    WasteBin.find(filter).sort(sort).skip(skip).limit(limit),
    WasteBin.countDocuments(filter),
  ]);

  return paginatedResponse(res, bins, total, page, limit);
});

// GET /api/bins/:id
const getBinById = asyncHandler(async (req, res) => {
  const bin = await WasteBin.findById(req.params.id);
  if (!bin) {
    throw new AppError('Waste bin not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: bin,
  });
});

// PUT /api/bins/:id (Admin / Worker empty or update)
const updateBin = asyncHandler(async (req, res) => {
  const bin = await WasteBin.findById(req.params.id);
  if (!bin) {
    throw new AppError('Waste bin not found.', 404);
  }

  const prevStatus = bin.status;
  const {
    locationName,
    area,
    address,
    latitude,
    longitude,
    capacity,
    currentFillPercentage,
    wasteCategory,
    emptyBin,
  } = req.body;

  if (req.user.role === 'WORKER') {
    if (emptyBin === true || currentFillPercentage !== undefined) {
      bin.currentFillPercentage = emptyBin ? 0 : Number(currentFillPercentage);
    } else {
      throw new AppError('Workers can only update bin fill percentage or empty a bin.', 403);
    }
  } else {
    if (locationName !== undefined) bin.locationName = locationName;
    if (area !== undefined) bin.area = area;
    if (address !== undefined) bin.address = address;
    if (latitude !== undefined) bin.latitude = Number(latitude);
    if (longitude !== undefined) bin.longitude = Number(longitude);
    if (capacity !== undefined) bin.capacity = Number(capacity);
    if (wasteCategory !== undefined) bin.wasteCategory = wasteCategory;
    if (emptyBin === true) {
      bin.currentFillPercentage = 0;
    } else if (currentFillPercentage !== undefined) {
      bin.currentFillPercentage = Number(currentFillPercentage);
    }
  }

  bin.lastUpdated = new Date();
  await bin.save();

  if (bin.status === 'Overflowing' && prevStatus !== 'Overflowing') {
    await notifyAdmins({
      title: `Smart Bin Overflowing: ${bin.binCode}`,
      message: `${bin.binCode} in ${bin.area} reached ${bin.currentFillPercentage}% fill capacity and requires immediate collection.`,
      type: 'Alert',
    });
  }

  res.status(200).json({
    success: true,
    message: emptyBin ? 'Waste bin emptied successfully.' : 'Waste bin updated successfully.',
    data: bin,
  });
});

// DELETE /api/bins/:id (Admin)
const deleteBin = asyncHandler(async (req, res) => {
  const bin = await WasteBin.findByIdAndDelete(req.params.id);
  if (!bin) {
    throw new AppError('Waste bin not found.', 404);
  }

  res.status(200).json({
    success: true,
    message: 'Waste bin deleted successfully.',
  });
});

// POST /api/bins/simulate (Admin)
const triggerSimulation = asyncHandler(async (req, res) => {
  const maxDelta = Math.min(30, Math.max(1, Number(req.body?.maxDelta) || 10));
  const summary = await simulateBinTick({ maxDelta });

  res.status(200).json({
    success: true,
    message: `Simulated sensor update completed across ${summary.totalChecked} bins.`,
    data: summary,
  });
});

module.exports = {
  createBin,
  getBins,
  getBinById,
  updateBin,
  deleteBin,
  triggerSimulation,
};
