const User = require('../models/User');
const Worker = require('../models/Worker');
const Assignment = require('../models/Assignment');
const WasteRequest = require('../models/WasteRequest');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateNextId } = require('../utils/idGenerator');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { runWithTransaction } = require('../services/transactionService');

const AREA_CENTERS = {
  Labbipet: { lat: 16.5062, lng: 80.6416 },
  'Benz Circle': { lat: 16.5059, lng: 80.6479 },
  Moghalrajpuram: { lat: 16.5094, lng: 80.6401 },
  Governorpet: { lat: 16.5194, lng: 80.6303 },
  Suryaraopet: { lat: 16.5131, lng: 80.6358 },
  Patamata: { lat: 16.5005, lng: 80.6664 },
  Gunadala: { lat: 16.5299, lng: 80.6501 },
  Bhavanipuram: { lat: 16.5345, lng: 80.6119 },
  'Auto Nagar': { lat: 16.4775, lng: 80.6897 },
  Kanuru: { lat: 16.4741, lng: 80.6899 },
  Poranki: { lat: 16.4539, lng: 80.7099 },
  Penamaluru: { lat: 16.4847, lng: 80.7151 },
};

// GET /api/workers (Admin)
const getWorkers = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'createdAt', [
    'createdAt',
    'workerId',
    'assignedArea',
    'availability',
    'completedAssignments',
  ]);

  const filter = {};
  if (req.query.assignedArea) filter.assignedArea = req.query.assignedArea;
  if (req.query.availability) filter.availability = req.query.availability;

  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    const matchingUsers = await User.find({
      role: 'WORKER',
      $or: [{ name: regex }, { email: regex }],
    })
      .select('_id')
      .lean();
    const userIds = matchingUsers.map((u) => u._id);

    filter.$or = [
      { workerId: regex },
      { employeeCode: regex },
      { assignedArea: regex },
      { vehicleNumber: regex },
      ...(userIds.length ? [{ userId: { $in: userIds } }] : []),
    ];
  }

  const [workers, total] = await Promise.all([
    Worker.find(filter)
      .populate('userId', 'userId name email phone address area isActive role')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Worker.countDocuments(filter),
  ]);

  return paginatedResponse(res, workers, total, page, limit);
});

// POST /api/workers (Admin)
const createWorker = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    phone,
    address,
    assignedArea,
    vehicleNumber,
    vehicleType,
    availability,
    dailyCapacityKg,
    existingUserId,
  } = req.body;

  const result = await runWithTransaction(async (session) => {
    let userDoc;
    if (existingUserId) {
      userDoc = await User.findById(existingUserId).session(session || null);
      if (!userDoc) throw new AppError('Referenced user not found.', 404);
      const existingWorker = await Worker.findOne({ userId: userDoc._id }).session(session || null);
      if (existingWorker) {
        throw new AppError('A worker profile already exists for this user.', 409);
      }
      userDoc.role = 'WORKER';
      await userDoc.save({ session });
    } else {
      const dupEmail = await User.findOne({ email: email.toLowerCase() }).session(session || null);
      if (dupEmail) {
        throw new AppError('An account with this email already exists.', 409);
      }
      const userId = await generateNextId(User, 'userId', 'USR', 4);
      const createdUsers = await User.create(
        [
          {
            userId,
            name,
            email: email.toLowerCase(),
            password,
            phone: phone || '',
            address: address || `${assignedArea}, Vijayawada`,
            area: assignedArea,
            role: 'WORKER',
            isActive: true,
            isPlaceholderPassword: false,
          },
        ],
        session ? { session } : {}
      );
      userDoc = createdUsers[0];
    }

    const workerId = await generateNextId(Worker, 'workerId', 'WRK', 4);
    const employeeCode = await generateNextId(Worker, 'employeeCode', 'EMP-', 4);

    const createdWorkers = await Worker.create(
      [
        {
          userId: userDoc._id,
          workerId,
          employeeCode,
          assignedArea,
          vehicleNumber: vehicleNumber || '',
          vehicleType: vehicleType || 'Van',
          availability: availability || 'Available',
          dailyCapacityKg: Number(dailyCapacityKg) || 250,
          contactNumber: phone || userDoc.phone || '',
        },
      ],
      session ? { session } : {}
    );

    return createdWorkers[0];
  });

  const populated = await Worker.findById(result._id).populate(
    'userId',
    'userId name email phone address area isActive role'
  );

  res.status(201).json({
    success: true,
    message: 'Worker account created successfully.',
    data: populated,
  });
});

// GET /api/workers/tasks (Worker or Admin)
const getWorkerTasks = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'scheduledDate', [
    'scheduledDate',
    'assignedDate',
    'status',
    'createdAt',
  ]);

  let worker;
  if (req.user.role === 'WORKER') {
    worker = await Worker.findOne({ userId: req.user._id });
    if (!worker) {
      throw new AppError('Worker profile not found for current user.', 404);
    }
  } else if (req.user.role === 'ADMIN' && req.query.workerId) {
    worker = await Worker.findById(req.query.workerId);
    if (!worker) throw new AppError('Worker not found.', 404);
  }

  const filter = {};
  if (worker) {
    filter.workerId = worker._id;
  }
  if (req.query.status) {
    filter.status = req.query.status;
  }

  const [assignments, total] = await Promise.all([
    Assignment.find(filter)
      .populate({
        path: 'requestId',
        populate: { path: 'citizenId', select: 'userId name phone email address area' },
      })
      .populate({
        path: 'workerId',
        populate: { path: 'userId', select: 'userId name email phone' },
      })
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Assignment.countDocuments(filter),
  ]);

  return paginatedResponse(res, assignments, total, page, limit);
});

// GET /api/workers/:id
const getWorkerById = asyncHandler(async (req, res) => {
  const worker = await Worker.findById(req.params.id).populate(
    'userId',
    'userId name email phone address area isActive role'
  );
  if (!worker) {
    throw new AppError('Worker not found.', 404);
  }

  if (
    req.user.role === 'WORKER' &&
    String(worker.userId._id) !== String(req.user._id)
  ) {
    throw new AppError('You do not have permission to view another worker profile.', 403);
  }

  res.status(200).json({
    success: true,
    data: worker,
  });
});

// PUT /api/workers/:id
const updateWorker = asyncHandler(async (req, res) => {
  const worker = await Worker.findById(req.params.id);
  if (!worker) {
    throw new AppError('Worker not found.', 404);
  }

  if (req.user.role === 'WORKER') {
    if (String(worker.userId) !== String(req.user._id)) {
      throw new AppError('You can only update your own worker availability.', 403);
    }
    if (req.body.availability) {
      worker.availability = req.body.availability;
    }
    await worker.save();
    return res.status(200).json({
      success: true,
      message: 'Availability updated.',
      data: worker,
    });
  }

  const {
    assignedArea,
    vehicleNumber,
    vehicleType,
    availability,
    dailyCapacityKg,
    contactNumber,
    name,
    phone,
    isActive,
  } = req.body;

  if (assignedArea !== undefined) worker.assignedArea = assignedArea;
  if (vehicleNumber !== undefined) worker.vehicleNumber = vehicleNumber;
  if (vehicleType !== undefined) worker.vehicleType = vehicleType;
  if (availability !== undefined) worker.availability = availability;
  if (dailyCapacityKg !== undefined) worker.dailyCapacityKg = Number(dailyCapacityKg);
  if (contactNumber !== undefined) worker.contactNumber = contactNumber;

  await worker.save();

  const userUpdates = {};
  if (name !== undefined) userUpdates.name = name;
  if (phone !== undefined) userUpdates.phone = phone;
  if (assignedArea !== undefined) userUpdates.area = assignedArea;
  if (isActive !== undefined) userUpdates.isActive = Boolean(isActive);

  if (Object.keys(userUpdates).length > 0) {
    await User.updateOne({ _id: worker.userId }, { $set: userUpdates });
  }

  const populated = await Worker.findById(worker._id).populate(
    'userId',
    'userId name email phone address area isActive role'
  );

  return res.status(200).json({
    success: true,
    message: 'Worker updated successfully.',
    data: populated,
  });
});

// PUT /api/workers/location (Worker / Admin)
const updateWorkerLocation = asyncHandler(async (req, res) => {
  const { latitude, longitude, accuracyMeters, speedKmh, workerId } = req.body;

  let worker;
  if (req.user.role === 'ADMIN' && workerId) {
    worker = await Worker.findById(workerId);
  } else {
    worker = await Worker.findOne({ userId: req.user._id });
  }

  if (!worker) {
    throw new AppError('Worker profile not found.', 404);
  }

  worker.currentLocation = {
    latitude: Number(latitude),
    longitude: Number(longitude),
    accuracyMeters:
      accuracyMeters !== undefined && accuracyMeters !== null ? Number(accuracyMeters) : null,
    speedKmh: speedKmh !== undefined && speedKmh !== null ? Number(speedKmh) : 0,
    updatedAt: new Date(),
  };
  await worker.save();

  res.status(200).json({
    success: true,
    message: 'Live GPS location updated.',
    data: {
      workerId: worker.workerId,
      currentLocation: worker.currentLocation,
    },
  });
});

// GET /api/workers/live-fleet (Role-scoped fleet & route tracking)
const getLiveFleet = asyncHandler(async (req, res) => {
  let workerFilter = {};
  let allowedRequestIds = null;

  if (req.user.role === 'WORKER') {
    const myWorker = await Worker.findOne({ userId: req.user._id }).select('_id').lean();
    if (!myWorker) throw new AppError('Worker profile not found.', 404);
    workerFilter = { _id: myWorker._id };
  } else if (req.user.role === 'CITIZEN') {
    const myReqs = await WasteRequest.find({
      citizenId: req.user._id,
      status: { $in: ['Assigned', 'Accepted', 'In Progress'] },
    })
      .select('_id')
      .lean();
    allowedRequestIds = myReqs.map((r) => r._id);
    const myAssignments = await Assignment.find({
      requestId: { $in: allowedRequestIds },
      status: { $ne: 'Cancelled' },
    })
      .select('workerId')
      .lean();
    const workerIds = [...new Set(myAssignments.map((a) => String(a.workerId)))];
    workerFilter = { _id: { $in: workerIds } };
  }

  const workers = await Worker.find(workerFilter)
    .populate('userId', 'name email phone isActive')
    .sort({ completedAssignments: -1 })
    .lean();

  const workerIds = workers.map((w) => w._id);
  const assignFilter = {
    workerId: { $in: workerIds },
    status: { $in: ['Assigned', 'Accepted', 'In Progress', 'Completed'] },
  };
  if (allowedRequestIds) {
    assignFilter.requestId = { $in: allowedRequestIds };
  }

  const assignments = await Assignment.find(assignFilter)
    .populate(
      'requestId',
      'requestId wasteCategory priority status area address latitude longitude locationSource gpsPinnedAt scheduledDate'
    )
    .sort({ scheduledDate: 1, updatedAt: -1 })
    .lean();

  const assignByWorker = new Map();
  for (const a of assignments) {
    const key = String(a.workerId);
    if (!assignByWorker.has(key)) assignByWorker.set(key, []);
    assignByWorker.get(key).push(a);
  }

  const vehicles = workers
    .filter((w) => w.userId?.isActive !== false)
    .map((w) => {
      const list = assignByWorker.get(String(w._id)) || [];
      const activeStops = list.filter((a) =>
        ['Assigned', 'Accepted', 'In Progress'].includes(a.status)
      );
      const completedStops = list.filter((a) => a.status === 'Completed');
      const nextStopAssignment =
        activeStops.find((a) => a.status === 'In Progress') || activeStops[0] || null;

      const hasLiveGps =
        w.currentLocation?.latitude !== null &&
        w.currentLocation?.latitude !== undefined &&
        w.currentLocation?.longitude !== null &&
        w.currentLocation?.longitude !== undefined;

      const fallback = AREA_CENTERS[w.assignedArea] || AREA_CENTERS.Labbipet;
      const lat = hasLiveGps
        ? Number(w.currentLocation.latitude)
        : nextStopAssignment?.requestId?.latitude
        ? Number(nextStopAssignment.requestId.latitude)
        : fallback.lat;
      const lng = hasLiveGps
        ? Number(w.currentLocation.longitude)
        : nextStopAssignment?.requestId?.longitude
        ? Number(nextStopAssignment.requestId.longitude)
        : fallback.lng;

      const denom = activeStops.length + Math.min(completedStops.length, 5);
      const progressPercent =
        denom > 0
          ? Math.round((Math.min(completedStops.length, 5) / denom) * 100)
          : w.totalAssignments > 0
          ? Math.round((w.completedAssignments / w.totalAssignments) * 100)
          : 0;

      const statusLabel = activeStops.some((s) => s.status === 'In Progress')
        ? 'On Route'
        : w.availability === 'Off Duty'
        ? 'Off Duty'
        : activeStops.length > 0
        ? 'Dispatched'
        : w.availability;

      return {
        _id: w._id,
        workerId: w.workerId,
        workerName: w.userId?.name || w.workerId,
        vehicleNumber: w.vehicleNumber || w.employeeCode,
        vehicleType: w.vehicleType,
        assignedArea: w.assignedArea,
        availability: w.availability,
        statusLabel,
        hasLiveGps,
        latitude: lat,
        longitude: lng,
        accuracyMeters: w.currentLocation?.accuracyMeters ?? null,
        lastGpsUpdate: w.currentLocation?.updatedAt || w.updatedAt,
        progressPercent,
        activeStopsCount: activeStops.length,
        completedCount: completedStops.length,
        nextStop: nextStopAssignment?.requestId
          ? {
              requestId: nextStopAssignment.requestId.requestId,
              address: nextStopAssignment.requestId.address,
              area: nextStopAssignment.requestId.area,
              status: nextStopAssignment.status,
              priority: nextStopAssignment.requestId.priority,
              latitude: nextStopAssignment.requestId.latitude,
              longitude: nextStopAssignment.requestId.longitude,
            }
          : null,
        stops: activeStops
          .filter((a) => a.requestId?.latitude && a.requestId?.longitude)
          .slice(0, 8)
          .map((a) => ({
            assignmentId: a.assignmentId,
            requestId: a.requestId.requestId,
            status: a.status,
            priority: a.requestId.priority,
            wasteCategory: a.requestId.wasteCategory,
            area: a.requestId.area,
            address: a.requestId.address,
            latitude: a.requestId.latitude,
            longitude: a.requestId.longitude,
            locationSource: a.requestId.locationSource || 'Area Preset',
            gpsPinnedAt: a.requestId.gpsPinnedAt || null,
          })),
      };
    });

  res.status(200).json({
    success: true,
    timestamp: new Date().toISOString(),
    data: vehicles,
  });
});

module.exports = {
  getWorkers,
  createWorker,
  getWorkerTasks,
  getWorkerById,
  updateWorker,
  updateWorkerLocation,
  getLiveFleet,
};
