const Assignment = require('../models/Assignment');
const WasteRequest = require('../models/WasteRequest');
const Worker = require('../models/Worker');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateNextId } = require('../utils/idGenerator');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { runWithTransaction } = require('../services/transactionService');
const { createNotification, notifyAdmins } = require('../services/notificationService');

// POST /api/assignments (Admin)
const createAssignment = asyncHandler(async (req, res) => {
  const { requestId, workerId, scheduledDate, remarks } = req.body;

  const assignment = await runWithTransaction(async (session) => {
    const wasteRequest = await WasteRequest.findById(requestId).session(session || null);
    if (!wasteRequest) {
      throw new AppError('Waste request not found.', 404);
    }

    if (!['Pending', 'Assigned'].includes(wasteRequest.status)) {
      throw new AppError(
        `Cannot assign worker to a request with status "${wasteRequest.status}".`,
        400
      );
    }

    const worker = await Worker.findById(workerId)
      .populate('userId', 'isActive name')
      .session(session || null);
    if (!worker) {
      throw new AppError('Worker not found.', 404);
    }
    if (!worker.userId?.isActive) {
      throw new AppError('Cannot assign task to an inactive worker account.', 400);
    }

    // Cancel any prior active assignment if reassigning
    await Assignment.updateMany(
      { requestId: wasteRequest._id, status: { $in: ['Assigned', 'Accepted'] } },
      { $set: { status: 'Cancelled' } },
      session ? { session } : {}
    );

    const assignmentId = await generateNextId(Assignment, 'assignmentId', 'ASN', 5);
    const parsedScheduledDate = new Date(scheduledDate);

    const created = await Assignment.create(
      [
        {
          assignmentId,
          requestId: wasteRequest._id,
          workerId: worker._id,
          assignedBy: req.user._id,
          assignedDate: new Date(),
          scheduledDate: parsedScheduledDate,
          status: 'Assigned',
          remarks: remarks || '',
        },
      ],
      session ? { session } : {}
    );

    wasteRequest.status = 'Assigned';
    wasteRequest.scheduledDate = parsedScheduledDate;
    await wasteRequest.save({ session });

    worker.totalAssignments += 1;
    await worker.save({ session });

    await createNotification(
      {
        userId: worker.userId._id,
        requestId: wasteRequest._id,
        title: `New Collection Assigned: ${wasteRequest.requestId}`,
        message: `You have been assigned request ${wasteRequest.requestId} (${wasteRequest.wasteCategory}, ${wasteRequest.priority}) in ${wasteRequest.area}.`,
        type: 'Assignment',
      },
      session
    );

    await createNotification(
      {
        userId: wasteRequest.citizenId,
        requestId: wasteRequest._id,
        title: 'Worker Assigned to Your Request',
        message: `Worker ${worker.userId.name} has been assigned to your request ${wasteRequest.requestId} for ${parsedScheduledDate.toISOString().slice(0, 10)}.`,
        type: 'Assignment',
      },
      session
    );

    return created[0];
  });

  const populated = await Assignment.findById(assignment._id)
    .populate({
      path: 'requestId',
      populate: { path: 'citizenId', select: 'userId name phone area' },
    })
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name email phone' },
    })
    .populate('assignedBy', 'userId name');

  res.status(201).json({
    success: true,
    message: 'Worker assigned successfully.',
    data: populated,
  });
});

// GET /api/assignments
const getAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query, 'assignedDate', [
    'assignedDate',
    'scheduledDate',
    'status',
    'assignmentId',
  ]);

  const filter = {};
  if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id }).lean();
    if (!worker) throw new AppError('Worker profile not found.', 404);
    filter.workerId = worker._id;
  } else if (req.query.workerId) {
    filter.workerId = req.query.workerId;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const regex = new RegExp(req.query.search.trim(), 'i');
    filter.$or = [{ assignmentId: regex }, { remarks: regex }];
  }

  const [assignments, total] = await Promise.all([
    Assignment.find(filter)
      .populate({
        path: 'requestId',
        populate: { path: 'citizenId', select: 'userId name phone area' },
      })
      .populate({
        path: 'workerId',
        populate: { path: 'userId', select: 'userId name email phone' },
      })
      .populate('assignedBy', 'userId name')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Assignment.countDocuments(filter),
  ]);

  return paginatedResponse(res, assignments, total, page, limit);
});

// GET /api/assignments/:id
const getAssignmentById = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id)
    .populate({
      path: 'requestId',
      populate: { path: 'citizenId', select: 'userId name phone address area' },
    })
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name email phone' },
    })
    .populate('assignedBy', 'userId name');

  if (!assignment) {
    throw new AppError('Assignment not found.', 404);
  }

  if (req.user.role === 'WORKER') {
    const worker = await Worker.findOne({ userId: req.user._id }).lean();
    if (!worker || String(assignment.workerId._id) !== String(worker._id)) {
      throw new AppError('You do not have permission to view another worker\'s assignment.', 403);
    }
  }

  res.status(200).json({
    success: true,
    data: assignment,
  });
});

// PUT /api/assignments/:id
const updateAssignment = asyncHandler(async (req, res) => {
  const { status, scheduledDate, remarks } = req.body;

  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) {
    throw new AppError('Assignment not found.', 404);
  }

  const worker = await Worker.findById(assignment.workerId);
  const wasteRequest = await WasteRequest.findById(assignment.requestId);

  if (req.user.role === 'WORKER') {
    if (!worker || String(worker.userId) !== String(req.user._id)) {
      throw new AppError('You cannot modify another worker\'s assignment.', 403);
    }
    const validWorkerMoves = {
      Assigned: ['Accepted'],
      Accepted: ['In Progress'],
    };
    const allowed = validWorkerMoves[assignment.status] || [];
    if (!status || !allowed.includes(status)) {
      throw new AppError(
        `Invalid worker status transition from "${assignment.status}" to "${status}".`,
        400
      );
    }
  }

  if (scheduledDate && req.user.role === 'ADMIN') {
    assignment.scheduledDate = new Date(scheduledDate);
    if (wasteRequest) {
      wasteRequest.scheduledDate = assignment.scheduledDate;
    }
  }
  if (remarks !== undefined) assignment.remarks = remarks;

  if (status && status !== assignment.status) {
    const validAdminMoves = {
      Assigned: ['Accepted', 'In Progress', 'Cancelled'],
      Accepted: ['In Progress', 'Cancelled'],
      'In Progress': ['Completed', 'Cancelled'],
      Completed: [],
      Cancelled: [],
    };
    if (req.user.role === 'ADMIN' && !(validAdminMoves[assignment.status] || []).includes(status)) {
      throw new AppError(`Invalid transition from "${assignment.status}" to "${status}".`, 400);
    }

    assignment.status = status;
    if (wasteRequest) {
      wasteRequest.status = status;
      await wasteRequest.save();
    }

    if (worker && status === 'In Progress') {
      worker.availability = 'Busy';
      await worker.save();
    }

    if (wasteRequest) {
      await createNotification({
        userId: wasteRequest.citizenId,
        requestId: wasteRequest._id,
        title: `Collection ${status}`,
        message: `Your request ${wasteRequest.requestId} is now ${status}.`,
        type: 'Assignment',
      });

      if (['Accepted', 'In Progress'].includes(status)) {
        await notifyAdmins({
          requestId: wasteRequest._id,
          title: `Task ${assignment.assignmentId} ${status}`,
          message: `Request ${wasteRequest.requestId} was marked ${status}.`,
          type: 'Assignment',
        });
      }
    }
  }

  await assignment.save();

  const populated = await Assignment.findById(assignment._id)
    .populate({
      path: 'requestId',
      populate: { path: 'citizenId', select: 'userId name phone area' },
    })
    .populate({
      path: 'workerId',
      populate: { path: 'userId', select: 'userId name email phone' },
    });

  res.status(200).json({
    success: true,
    message: 'Assignment updated successfully.',
    data: populated,
  });
});

module.exports = {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
};
