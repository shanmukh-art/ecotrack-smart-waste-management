const Collection = require('../models/Collection');
const WasteRequest = require('../models/WasteRequest');
const Assignment = require('../models/Assignment');
const Worker = require('../models/Worker');
const WasteBin = require('../models/WasteBin');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateNextId } = require('../utils/idGenerator');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { uploadImage } = require('../config/cloudinary');
const { runWithTransaction } = require('../services/transactionService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

// POST /api/collections (Worker / Admin)
const createCollection = asyncHandler(async (req, res) => {
  const { requestId, binId, collectedWeight, disposalMethod, remarks } = req.body;

  let completionImage = req.body.completionImage || '';
  if (req.file) {
    completionImage = await uploadImage(req.file, 'ecotrack/collections');
  }

  const collection = await runWithTransaction(async (session) => {
    const wasteRequest = await WasteRequest.findById(requestId).session(session || null);
    if (!wasteRequest) {
      throw new AppError('Waste request not found.', 404);
    }

    if (!['Accepted', 'In Progress'].includes(wasteRequest.status)) {
      throw new AppError(
        `Request must be "Accepted" or "In Progress" before completion (current: "${wasteRequest.status}").`,
        400
      );
    }

    const existingCollection = await Collection.findOne({ requestId: wasteRequest._id }).session(
      session || null
    );
    if (existingCollection) {
      throw new AppError('A collection record already exists for this waste request.', 409);
    }

    let worker;
    if (req.user.role === 'WORKER') {
      worker = await Worker.findOne({ userId: req.user._id }).session(session || null);
      if (!worker) throw new AppError('Worker profile not found.', 404);
    } else if (req.body.workerId) {
      worker = await Worker.findById(req.body.workerId).session(session || null);
    }

    const assignment = await Assignment.findOne({
      requestId: wasteRequest._id,
      ...(worker ? { workerId: worker._id } : {}),
      status: { $in: ['Assigned', 'Accepted', 'In Progress'] },
    })
      .sort({ createdAt: -1 })
      .session(session || null);

    if (req.user.role === 'WORKER' && !assignment) {
      throw new AppError('You are not assigned to this waste request.', 403);
    }

    if (!worker && assignment) {
      worker = await Worker.findById(assignment.workerId).session(session || null);
    }
    if (!worker) {
      throw new AppError('Assigned worker could not be resolved for this collection.', 400);
    }

    let bin = null;
    if (binId) {
      bin = await WasteBin.findById(binId).session(session || null);
      if (!bin) throw new AppError('Referenced waste bin not found.', 404);
    }

    const collectionId = await generateNextId(Collection, 'collectionId', 'COL', 5);

    const created = await Collection.create(
      [
        {
          collectionId,
          requestId: wasteRequest._id,
          workerId: worker._id,
          binId: bin ? bin._id : null,
          wasteCategory: wasteRequest.wasteCategory,
          collectedWeight: Number(collectedWeight),
          disposalMethod: disposalMethod || 'Recycling',
          completionImage,
          collectionDate: new Date(),
          remarks: remarks || '',
        },
      ],
      session ? { session } : {}
    );

    wasteRequest.status = 'Completed';
    await wasteRequest.save({ session });

    if (assignment) {
      assignment.status = 'Completed';
      await assignment.save({ session });
    }

    worker.completedAssignments += 1;
    const activeRemaining = await Assignment.countDocuments({
      workerId: worker._id,
      _id: { $ne: assignment?._id },
      status: 'In Progress',
    }).session(session || null);
    if (activeRemaining === 0 && worker.availability === 'Busy') {
      worker.availability = 'Available';
    }
    await worker.save({ session });

    if (bin) {
      bin.lastUpdated = new Date();
      await bin.save({ session });
    }

    await createNotification(
      {
        userId: wasteRequest.citizenId,
        requestId: wasteRequest._id,
        title: `Collection Completed: ${wasteRequest.requestId}`,
        message: `Your ${wasteRequest.wasteCategory} waste pickup (${Number(collectedWeight).toFixed(2)} kg) has been completed and processed via ${disposalMethod || 'Recycling'}.`,
        type: 'Collection',
      },
      session
    );

    await notifyAdmins(
      {
        requestId: wasteRequest._id,
        title: `Collection Logged: ${collectionId}`,
        message: `Request ${wasteRequest.requestId} (${Number(collectedWeight).toFixed(2)} kg) was completed in ${wasteRequest.area}.`,
        type: 'Collection',
      },
      session
    );

    return created[0];
  });

  const populated = await Collection.findById(collection._id)
    .populate('requestId', 'requestId wasteCategory area address status citizenId')
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name email' },
    })
    .populate('binId', 'binId binCode area locationName');

  res.status(201).json({
    success: true,
    message: 'Collection recorded and request marked Completed.',
    data: populated,
  });
});

// GET /api/collections
const getCollections = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'collectionDate', [
    'collectionDate',
    'collectedWeight',
    'collectionId',
  ]);

  const filter = {};

  if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id }).lean();
    if (!worker) throw new AppError('Worker profile not found.', 404);
    filter.workerId = worker._id;
  } else if (req.user.role === 'CITIZEN') {
    const myRequests = await WasteRequest.find({ citizenId: req.user._id })
      .select('_id')
      .lean();
    filter.requestId = { $in: myRequests.map((r) => r._id) };
  }

  if (req.query.wasteCategory) filter.wasteCategory = req.query.wasteCategory;
  if (req.query.disposalMethod) filter.disposalMethod = req.query.disposalMethod;

  if (req.query.startDate || req.query.endDate) {
    filter.collectionDate = {};
    if (req.query.startDate) filter.collectionDate.$gte = new Date(req.query.startDate);
    if (req.query.endDate) {
      const end = new Date(req.query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.collectionDate.$lte = end;
    }
  }

  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ collectionId: regex }, { remarks: regex }, { disposalMethod: regex }];
  }

  const [collections, total] = await Promise.all([
    Collection.find(filter)
      .populate({
        path: 'requestId',
        select: 'requestId wasteCategory area address priority citizenId',
        populate: { path: 'citizenId', select: 'userId name' },
      })
      .populate({
        path: 'workerId',
        populate: { path: 'userId', select: 'userId name email' },
      })
      .populate('binId', 'binId binCode area locationName')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Collection.countDocuments(filter),
  ]);

  return paginatedResponse(res, collections, total, page, limit);
});

// GET /api/collections/:id
const getCollectionById = asyncHandler(async (req, res) => {
  const collection = await Collection.findById(req.params.id)
    .populate({
      path: 'requestId',
      populate: { path: 'citizenId', select: 'userId name email phone address area' },
    })
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name email phone' },
    })
    .populate('binId', 'binId binCode locationName area latitude longitude');

  if (!collection) {
    throw new AppError('Collection record not found.', 404);
  }

  if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id }).lean();
    if (!worker || String(collection.workerId._id) !== String(worker._id)) {
      throw new AppError('You cannot view another worker\'s collection record.', 403);
    }
  } else if (req.user.role === 'CITIZEN') {
    if (String(collection.requestId?.citizenId?._id) !== String(req.user._id)) {
      throw new AppError('You do not have permission to view this collection record.', 403);
    }
  }

  res.status(200).json({
    success: true,
    data: collection,
  });
});

module.exports = {
  createCollection,
  getCollections,
  getCollectionById,
};
