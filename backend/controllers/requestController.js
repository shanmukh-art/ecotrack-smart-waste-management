const WasteRequest = require('../models/WasteRequest');
const Worker = require('../models/Worker');
const Assignment = require('../models/Assignment');
const Collection = require('../models/Collection');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateNextId } = require('../utils/idGenerator');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { uploadImage } = require('../config/cloudinary');
const { createNotification, notifyAdmins } = require('../services/notificationService');

const ALLOWED_TRANSITIONS = {
  Pending: ['Assigned', 'Rejected', 'Cancelled'],
  Assigned: ['Accepted', 'Cancelled', 'Rejected'],
  Accepted: ['In Progress', 'Cancelled'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
  Rejected: [],
};

// POST /api/requests (Citizen / Admin)
const createRequest = asyncHandler(async (req, res) => {
  const {
    wasteCategory,
    description,
    address,
    area,
    latitude,
    longitude,
    priority,
    locationSource,
    gpsAccuracyMeters,
    gpsPinnedAt,
  } = req.body;

  let imageUrl = req.body.imageUrl || '';
  if (req.file) {
    imageUrl = await uploadImage(req.file, 'ecotrack/requests');
  }

  const requestId = await generateNextId(WasteRequest, 'requestId', 'REQ', 5);
  const validSource = ['Live GPS', 'Map Click', 'Area Preset', 'Manual'].includes(locationSource)
    ? locationSource
    : 'Area Preset';
  const parsedAccuracy = Number(gpsAccuracyMeters);

  const wasteRequest = await WasteRequest.create({
    requestId,
    citizenId: req.user._id,
    wasteCategory,
    description,
    imageUrl,
    address,
    area: area || req.user.area || 'Labbipet',
    latitude: Number(latitude),
    longitude: Number(longitude),
    priority: priority || 'Medium',
    status: 'Pending',
    locationSource: validSource,
    gpsAccuracyMeters: Number.isFinite(parsedAccuracy) && parsedAccuracy >= 0 ? parsedAccuracy : null,
    gpsPinnedAt: gpsPinnedAt ? new Date(gpsPinnedAt) : validSource === 'Live GPS' || validSource === 'Map Click' ? new Date() : null,
  });

  await createNotification({
    userId: req.user._id,
    requestId: wasteRequest._id,
    title: 'Waste Pickup Request Submitted',
    message: `Your request ${wasteRequest.requestId} (${wasteRequest.wasteCategory}) in ${wasteRequest.area} has been submitted and is Pending review.`,
    type: 'Request',
  });

  await notifyAdmins({
    requestId: wasteRequest._id,
    title: `New Waste Request: ${wasteRequest.requestId}`,
    message: `${req.user.name} submitted a ${wasteRequest.priority} priority ${wasteRequest.wasteCategory} request in ${wasteRequest.area}.`,
    type: 'Request',
  });

  const populated = await WasteRequest.findById(wasteRequest._id).populate(
    'citizenId',
    'userId name email phone area'
  );

  res.status(201).json({
    success: true,
    message: 'Waste pickup request submitted successfully.',
    data: populated,
  });
});

// GET /api/requests
const getRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'createdAt', [
    'createdAt',
    'priority',
    'status',
    'requestId',
    'scheduledDate',
  ]);

  const filter = {};

  if (req.user.role === 'CITIZEN') {
    filter.citizenId = req.user._id;
  } else if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id }).lean();
    if (!worker) throw new AppError('Worker profile not found.', 404);
    const workerAssignments = await Assignment.find({ workerId: worker._id })
      .select('requestId')
      .lean();
    filter._id = { $in: workerAssignments.map((a) => a.requestId) };
  }

  if (req.query.wasteCategory) filter.wasteCategory = req.query.wasteCategory;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.area) filter.area = req.query.area;
  if (req.query.status) filter.status = req.query.status;

  if (req.query.startDate || req.query.endDate) {
    filter.createdAt = {};
    if (req.query.startDate) filter.createdAt.$gte = new Date(req.query.startDate);
    if (req.query.endDate) {
      const end = new Date(req.query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [
      { requestId: regex },
      { description: regex },
      { address: regex },
      { area: regex },
      { wasteCategory: regex },
    ];
  }

  const [requests, total] = await Promise.all([
    WasteRequest.find(filter)
      .populate('citizenId', 'userId name email phone area')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    WasteRequest.countDocuments(filter),
  ]);

  return paginatedResponse(res, requests, total, page, limit);
});

// GET /api/requests/:id
const getRequestById = asyncHandler(async (req, res) => {
  const wasteRequest = await WasteRequest.findById(req.params.id).populate(
    'citizenId',
    'userId name email phone address area'
  );

  if (!wasteRequest) {
    throw new AppError('Waste request not found.', 404);
  }

  if (
    req.user.role === 'CITIZEN' &&
    String(wasteRequest.citizenId._id) !== String(req.user._id)
  ) {
    throw new AppError('You do not have permission to view this request.', 403);
  }

  const assignment = await Assignment.findOne({ requestId: wasteRequest._id })
    .sort({ createdAt: -1 })
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name email phone' },
    })
    .populate('assignedBy', 'userId name email');

  if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id }).lean();
    if (!worker || !assignment || String(assignment.workerId._id) !== String(worker._id)) {
      throw new AppError('You are not assigned to this waste request.', 403);
    }
  }

  const collection = await Collection.findOne({ requestId: wasteRequest._id })
    .populate('binId', 'binId binCode locationName area')
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name' },
    });

  res.status(200).json({
    success: true,
    data: {
      ...wasteRequest.toJSON(),
      assignment,
      collection,
    },
  });
});

// PUT /api/requests/:id
const updateRequest = asyncHandler(async (req, res) => {
  const wasteRequest = await WasteRequest.findById(req.params.id);
  if (!wasteRequest) {
    throw new AppError('Waste request not found.', 404);
  }

  const isOwner = String(wasteRequest.citizenId) === String(req.user._id);
  if (req.user.role === 'CITIZEN' && !isOwner) {
    throw new AppError('You can only modify your own waste requests.', 403);
  }
  if (req.user.role === 'WORKER') {
    throw new AppError('Workers should update status via the status or assignments endpoints.', 403);
  }

  if (req.user.role === 'CITIZEN' && wasteRequest.status !== 'Pending') {
    throw new AppError('Only Pending requests can be edited by the citizen.', 400);
  }

  const editableFields = [
    'wasteCategory',
    'description',
    'address',
    'area',
    'latitude',
    'longitude',
    'priority',
  ];
  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      wasteRequest[field] =
        field === 'latitude' || field === 'longitude'
          ? Number(req.body[field])
          : req.body[field];
    }
  }

  if (req.file) {
    wasteRequest.imageUrl = await uploadImage(req.file, 'ecotrack/requests');
  }

  await wasteRequest.save();

  res.status(200).json({
    success: true,
    message: 'Waste request updated.',
    data: wasteRequest,
  });
});

// PUT /api/requests/:id/status
const updateRequestStatus = asyncHandler(async (req, res) => {
  const { status, rejectionReason } = req.body;
  const wasteRequest = await WasteRequest.findById(req.params.id);
  if (!wasteRequest) {
    throw new AppError('Waste request not found.', 404);
  }

  const currentStatus = wasteRequest.status;
  if (currentStatus === status) {
    return res.status(200).json({
      success: true,
      message: `Request is already ${status}.`,
      data: wasteRequest,
    });
  }

  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(status)) {
    throw new AppError(
      `Invalid status transition from "${currentStatus}" to "${status}".`,
      400
    );
  }

  // Role-specific authorization rules
  if (req.user.role === 'CITIZEN') {
    if (String(wasteRequest.citizenId) !== String(req.user._id)) {
      throw new AppError('You can only cancel your own waste requests.', 403);
    }
    if (status !== 'Cancelled' || !['Pending', 'Assigned'].includes(currentStatus)) {
      throw new AppError('Citizens can only cancel Pending or Assigned requests.', 403);
    }
  } else if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id });
    if (!worker) throw new AppError('Worker profile not found.', 404);

    const assignment = await Assignment.findOne({
      requestId: wasteRequest._id,
      workerId: worker._id,
      status: { $ne: 'Cancelled' },
    });
    if (!assignment) {
      throw new AppError('You are not assigned to this request.', 403);
    }
    if (!['Accepted', 'In Progress'].includes(status)) {
      throw new AppError(
        'Workers can only update status to Accepted or In Progress here; use /api/collections to complete.',
        400
      );
    }
    assignment.status = status;
    await assignment.save();

    if (status === 'In Progress') {
      worker.availability = 'Busy';
      await worker.save();
    }
  }

  wasteRequest.status = status;
  if (status === 'Rejected' && rejectionReason) {
    wasteRequest.rejectionReason = rejectionReason;
  }
  await wasteRequest.save();

  if (status === 'Cancelled' || status === 'Rejected') {
    await Assignment.updateMany(
      { requestId: wasteRequest._id, status: { $in: ['Assigned', 'Accepted'] } },
      { $set: { status: 'Cancelled' } }
    );
  }

  // Notify relevant parties
  const notifTitleMap = {
    Accepted: 'Assignment Accepted',
    'In Progress': 'Collection Started',
    Cancelled: 'Waste Request Cancelled',
    Rejected: 'Waste Request Rejected',
  };
  await createNotification({
    userId: wasteRequest.citizenId,
    requestId: wasteRequest._id,
    title: notifTitleMap[status] || 'Waste Request Updated',
    message: `Your waste request ${wasteRequest.requestId} status is now ${status}.${
      rejectionReason ? ` Reason: ${rejectionReason}` : ''
    }`,
    type: 'Request',
  });

  if (['Accepted', 'In Progress', 'Cancelled'].includes(status)) {
    await notifyAdmins({
      requestId: wasteRequest._id,
      title: `Request ${wasteRequest.requestId} ${status}`,
      message: `Waste request ${wasteRequest.requestId} in ${wasteRequest.area} transitioned to ${status}.`,
      type: 'Request',
    });
  }

  return res.status(200).json({
    success: true,
    message: `Request status updated to ${status}.`,
    data: wasteRequest,
  });
});

// DELETE /api/requests/:id
const deleteRequest = asyncHandler(async (req, res) => {
  const wasteRequest = await WasteRequest.findById(req.params.id);
  if (!wasteRequest) {
    throw new AppError('Waste request not found.', 404);
  }

  if (req.user.role === 'CITIZEN') {
    if (String(wasteRequest.citizenId) !== String(req.user._id)) {
      throw new AppError('You do not have permission to delete this request.', 403);
    }
    if (!['Pending', 'Cancelled'].includes(wasteRequest.status)) {
      throw new AppError('Only Pending or Cancelled requests can be deleted.', 400);
    }
  } else if (req.user.role === 'WORKER') {
    throw new AppError('Workers cannot delete waste requests.', 403);
  }

  await Assignment.deleteMany({ requestId: wasteRequest._id });
  await WasteRequest.deleteOne({ _id: wasteRequest._id });

  res.status(200).json({
    success: true,
    message: 'Waste request deleted successfully.',
  });
});

module.exports = {
  createRequest,
  getRequests,
  getRequestById,
  updateRequest,
  updateRequestStatus,
  deleteRequest,
};
