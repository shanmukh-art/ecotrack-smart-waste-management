const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Worker = require('../models/Worker');
const WasteRequest = require('../models/WasteRequest');
const WasteBin = require('../models/WasteBin');
const { computeBinStatus } = require('../models/WasteBin');
const Assignment = require('../models/Assignment');
const Collection = require('../models/Collection');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { generateNextId } = require('../utils/idGenerator');
const { runWithTransaction } = require('./transactionService');
const { createNotification, notifyAdmins } = require('./notificationService');
const { simulateBinTick } = require('./binSimulationService');

const AREA_COORDS = {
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

const MODEL_FALLBACKS = [
  env.geminiModel || 'gemini-3.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-flash-latest',
].filter((v, i, arr) => v && arr.indexOf(v) === i);

const MUTATING_TOOLS = new Set([
  'create_waste_request',
  'cancel_my_request',
  'mark_all_notifications_read',
  'update_my_profile',
  'update_my_availability',
  'accept_task',
  'start_collection',
  'complete_collection',
  'empty_bin',
  'assign_worker',
  'reject_request',
  'create_worker',
  'toggle_user_status',
  'register_smart_bin',
  'simulate_bins',
]);

const resolveRequestByIdentifier = async (identifier) => {
  if (!identifier) return null;
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await WasteRequest.findById(identifier);
    if (byId) return byId;
  }
  return WasteRequest.findOne({ requestId: String(identifier).trim().toUpperCase() });
};

const resolveWorkerByIdentifier = async (identifier) => {
  if (!identifier) return null;
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await Worker.findById(identifier).populate('userId', 'name isActive');
    if (byId) return byId;
  }
  const byCode = await Worker.findOne({
    workerId: String(identifier).trim().toUpperCase(),
  }).populate('userId', 'name isActive');
  if (byCode) return byCode;

  const user = await User.findOne({
    role: 'WORKER',
    name: new RegExp(String(identifier).trim(), 'i'),
  }).lean();
  if (user) {
    return Worker.findOne({ userId: user._id }).populate('userId', 'name isActive');
  }
  return null;
};

const resolveBinByIdentifier = async (identifier) => {
  if (!identifier) return null;
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    const byId = await WasteBin.findById(identifier);
    if (byId) return byId;
  }
  const upper = String(identifier).trim().toUpperCase();
  return WasteBin.findOne({ $or: [{ binId: upper }, { binCode: upper }] });
};

// =========================================================================
// Role-Based Tool Declarations
// =========================================================================
const COMMON_TOOLS = [
  {
    name: 'get_my_notifications',
    description: 'Get the current user notifications and unread count.',
    parameters: {
      type: 'OBJECT',
      properties: {
        unreadOnly: { type: 'BOOLEAN', description: 'Only return unread notifications if true' },
        limit: { type: 'NUMBER', description: 'Max notifications to return (default 10)' },
      },
    },
  },
  {
    name: 'mark_all_notifications_read',
    description: 'Mark all unread notifications for the current user as read.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_smart_bins',
    description: 'List smart waste bins, optionally filtered by area, status, or fill >= 70%.',
    parameters: {
      type: 'OBJECT',
      properties: {
        area: { type: 'STRING', description: 'Vijayawada locality e.g. Labbipet, Poranki' },
        status: { type: 'STRING', description: 'Normal | Moderate | Almost Full | Full | Overflowing' },
        needingCollection: { type: 'BOOLEAN', description: 'True to filter bins >= 70% full' },
        limit: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'update_my_profile',
    description: 'Update the logged-in user own profile fields (name, phone, address, area).',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        phone: { type: 'STRING' },
        address: { type: 'STRING' },
        area: { type: 'STRING' },
      },
    },
  },
];

const CITIZEN_TOOLS = [
  ...COMMON_TOOLS,
  {
    name: 'get_my_requests',
    description: 'List waste pickup requests submitted by the logged-in citizen.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING', description: 'Pending | Assigned | Accepted | In Progress | Completed | Cancelled | Rejected' },
        wasteCategory: { type: 'STRING', description: 'Organic | Plastic | Paper | E-waste | Hazardous | General' },
        limit: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'get_request_details',
    description: 'Get detailed status, assigned worker, and collection record for one of the citizen own requests.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING', description: 'Business ID like REQ00501 or MongoDB _id' },
      },
      required: ['requestId'],
    },
  },
  {
    name: 'create_waste_request',
    description: 'Submit a new waste pickup request for the logged-in citizen.',
    parameters: {
      type: 'OBJECT',
      properties: {
        wasteCategory: { type: 'STRING', description: 'Organic | Plastic | Paper | E-waste | Hazardous | General' },
        description: { type: 'STRING', description: 'Waste description (min 5 chars)' },
        address: { type: 'STRING', description: 'Street address' },
        area: { type: 'STRING', description: 'Vijayawada area e.g. Poranki, Labbipet, Benz Circle' },
        priority: { type: 'STRING', description: 'Low | Medium | High | Urgent' },
        latitude: { type: 'NUMBER' },
        longitude: { type: 'NUMBER' },
      },
      required: ['wasteCategory', 'description', 'address', 'area'],
    },
  },
  {
    name: 'cancel_my_request',
    description: 'Cancel one of the citizen own Pending or Assigned waste requests.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING', description: 'Request ID e.g. REQ00501' },
      },
      required: ['requestId'],
    },
  },
  {
    name: 'get_my_collections',
    description: 'View completed collection records for the logged-in citizen requests.',
    parameters: {
      type: 'OBJECT',
      properties: { limit: { type: 'NUMBER' } },
    },
  },
];

const WORKER_TOOLS = [
  ...COMMON_TOOLS,
  {
    name: 'get_my_tasks',
    description: 'List waste pickup assignments assigned to the logged-in worker.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING', description: 'Assigned | Accepted | In Progress | Completed | Cancelled' },
        limit: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'update_my_availability',
    description: 'Update the logged-in worker availability status.',
    parameters: {
      type: 'OBJECT',
      properties: {
        availability: { type: 'STRING', description: 'Available | Busy | Off Duty' },
      },
      required: ['availability'],
    },
  },
  {
    name: 'accept_task',
    description: 'Accept an Assigned pickup task assigned to the logged-in worker.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING', description: 'Request ID e.g. REQ00011' },
      },
      required: ['requestId'],
    },
  },
  {
    name: 'start_collection',
    description: 'Start collection on an Accepted task (sets status to In Progress).',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING', description: 'Request ID e.g. REQ00002' },
      },
      required: ['requestId'],
    },
  },
  {
    name: 'complete_collection',
    description: 'Complete an Accepted or In Progress task by logging collected weight (kg) and disposal method.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING', description: 'Request ID e.g. REQ00015' },
        collectedWeight: { type: 'NUMBER', description: 'Weight in kg (> 0)' },
        disposalMethod: { type: 'STRING', description: 'Recycling | Composting | Authorized Treatment | Landfill' },
        binCode: { type: 'STRING', description: 'Optional destination bin code e.g. VJA-BIN-0003 or BIN0003' },
        remarks: { type: 'STRING' },
      },
      required: ['requestId', 'collectedWeight'],
    },
  },
  {
    name: 'get_my_completed_collections',
    description: 'List collections completed by the logged-in worker.',
    parameters: {
      type: 'OBJECT',
      properties: { limit: { type: 'NUMBER' } },
    },
  },
  {
    name: 'empty_bin',
    description: 'Mark a smart bin as emptied (sets fill percentage to 0% Normal).',
    parameters: {
      type: 'OBJECT',
      properties: {
        binIdentifier: { type: 'STRING', description: 'BIN0016 or VJA-BIN-0016' },
      },
      required: ['binIdentifier'],
    },
  },
];

const ADMIN_TOOLS = [
  ...COMMON_TOOLS,
  {
    name: 'get_analytics_overview',
    description: 'Get live citywide analytics KPIs: citizens, workers, requests, collected kg, completion %, overflowing bins.',
    parameters: {
      type: 'OBJECT',
      properties: {
        area: { type: 'STRING', description: 'Optional area filter' },
      },
    },
  },
  {
    name: 'get_area_analytics',
    description: 'Get area-wise waste requests, collected kg, and smart bin metrics.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'get_worker_analytics',
    description: 'Get worker performance leaderboard (assignments, completion rate, collected kg).',
    parameters: {
      type: 'OBJECT',
      properties: { limit: { type: 'NUMBER' } },
    },
  },
  {
    name: 'list_requests',
    description: 'Search and filter waste requests across the entire city.',
    parameters: {
      type: 'OBJECT',
      properties: {
        status: { type: 'STRING' },
        priority: { type: 'STRING' },
        area: { type: 'STRING' },
        wasteCategory: { type: 'STRING' },
        search: { type: 'STRING' },
        limit: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'assign_worker',
    description: 'Assign a worker to a Pending or Assigned waste request and schedule pickup.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING', description: 'e.g. REQ00008' },
        workerIdentifier: { type: 'STRING', description: 'Worker ID e.g. WRK0004 or worker name' },
        scheduledDate: { type: 'STRING', description: 'YYYY-MM-DD (defaults to tomorrow if omitted)' },
        remarks: { type: 'STRING' },
      },
      required: ['requestId', 'workerIdentifier'],
    },
  },
  {
    name: 'reject_request',
    description: 'Reject a Pending waste request with a reason.',
    parameters: {
      type: 'OBJECT',
      properties: {
        requestId: { type: 'STRING' },
        reason: { type: 'STRING' },
      },
      required: ['requestId', 'reason'],
    },
  },
  {
    name: 'list_workers',
    description: 'List workers filtered by assignedArea or availability.',
    parameters: {
      type: 'OBJECT',
      properties: {
        assignedArea: { type: 'STRING' },
        availability: { type: 'STRING', description: 'Available | Busy | Off Duty' },
        limit: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'create_worker',
    description: 'Create a new field worker account and worker profile.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING' },
        email: { type: 'STRING' },
        password: { type: 'STRING' },
        assignedArea: { type: 'STRING' },
        phone: { type: 'STRING' },
        vehicleType: { type: 'STRING', description: 'Three-wheeler | Van | Truck | Compact' },
        vehicleNumber: { type: 'STRING' },
        dailyCapacityKg: { type: 'NUMBER' },
      },
      required: ['name', 'email', 'password', 'assignedArea'],
    },
  },
  {
    name: 'list_users',
    description: 'List users filtered by role, active status, or search term.',
    parameters: {
      type: 'OBJECT',
      properties: {
        role: { type: 'STRING', description: 'ADMIN | CITIZEN | WORKER' },
        isActive: { type: 'BOOLEAN' },
        search: { type: 'STRING' },
        limit: { type: 'NUMBER' },
      },
    },
  },
  {
    name: 'toggle_user_status',
    description: 'Activate or deactivate a user account by userId (e.g. USR0045) or email.',
    parameters: {
      type: 'OBJECT',
      properties: {
        userIdentifier: { type: 'STRING' },
        isActive: { type: 'BOOLEAN' },
      },
      required: ['userIdentifier', 'isActive'],
    },
  },
  {
    name: 'register_smart_bin',
    description: 'Register a new smart waste bin.',
    parameters: {
      type: 'OBJECT',
      properties: {
        locationName: { type: 'STRING' },
        area: { type: 'STRING' },
        capacity: { type: 'NUMBER' },
        wasteCategory: { type: 'STRING' },
        currentFillPercentage: { type: 'NUMBER' },
        latitude: { type: 'NUMBER' },
        longitude: { type: 'NUMBER' },
      },
      required: ['locationName', 'area', 'capacity'],
    },
  },
  {
    name: 'empty_bin',
    description: 'Empty a smart waste bin (reset fill percentage to 0% Normal).',
    parameters: {
      type: 'OBJECT',
      properties: {
        binIdentifier: { type: 'STRING', description: 'BIN0016 or VJA-BIN-0016' },
      },
      required: ['binIdentifier'],
    },
  },
  {
    name: 'simulate_bins',
    description: 'Run a simulated smart-bin sensor update tick and trigger overflow alerts for bins reaching >= 95%.',
    parameters: {
      type: 'OBJECT',
      properties: {
        maxDelta: { type: 'NUMBER', description: 'Max fill increase per bin (default 10)' },
      },
    },
  },
  {
    name: 'list_collections',
    description: 'List verified waste collection records.',
    parameters: {
      type: 'OBJECT',
      properties: {
        wasteCategory: { type: 'STRING' },
        disposalMethod: { type: 'STRING' },
        limit: { type: 'NUMBER' },
      },
    },
  },
];

const getToolsForRole = (role) => {
  if (role === 'ADMIN') return ADMIN_TOOLS;
  if (role === 'WORKER') return WORKER_TOOLS;
  return CITIZEN_TOOLS;
};

// =========================================================================
// RBAC-Enforced Tool Executor
// =========================================================================
const executeTool = async (name, args = {}, user) => {
  const allowedToolNames = new Set(getToolsForRole(user.role).map((t) => t.name));
  if (!allowedToolNames.has(name)) {
    throw new AppError(
      `Role "${user.role}" is not permitted to execute action "${name}".`,
      403
    );
  }

  const limit = Math.min(25, Math.max(1, Number(args.limit) || 10));

  switch (name) {
    // --- COMMON ---
    case 'get_my_notifications': {
      const filter = { userId: user._id };
      if (args.unreadOnly) filter.isRead = false;
      const [items, unreadCount] = await Promise.all([
        Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
        Notification.countDocuments({ userId: user._id, isRead: false }),
      ]);
      return {
        unreadCount,
        notifications: items.map((n) => ({
          notificationId: n.notificationId,
          title: n.title,
          message: n.message,
          type: n.type,
          isRead: n.isRead,
          createdAt: n.createdAt,
        })),
      };
    }

    case 'mark_all_notifications_read': {
      const result = await Notification.updateMany(
        { userId: user._id, isRead: false },
        { $set: { isRead: true } }
      );
      return { modifiedCount: result.modifiedCount };
    }

    case 'get_smart_bins': {
      const filter = {};
      if (args.area) filter.area = new RegExp(`^${String(args.area).trim()}$`, 'i');
      if (args.status) filter.status = args.status;
      if (args.needingCollection) filter.currentFillPercentage = { $gte: 70 };
      const bins = await WasteBin.find(filter)
        .sort({ currentFillPercentage: -1 })
        .limit(limit)
        .lean();
      return {
        count: bins.length,
        bins: bins.map((b) => ({
          binId: b.binId,
          binCode: b.binCode,
          area: b.area,
          locationName: b.locationName,
          wasteCategory: b.wasteCategory,
          currentFillPercentage: b.currentFillPercentage,
          capacity: b.capacity,
          status: b.status,
        })),
      };
    }

    case 'update_my_profile': {
      const doc = await User.findById(user._id);
      if (!doc) throw new AppError('User not found.', 404);
      if (args.name) doc.name = args.name;
      if (args.phone !== undefined) doc.phone = args.phone;
      if (args.address !== undefined) doc.address = args.address;
      if (args.area !== undefined) doc.area = args.area;
      await doc.save();
      return {
        name: doc.name,
        phone: doc.phone,
        address: doc.address,
        area: doc.area,
      };
    }

    // --- CITIZEN ---
    case 'get_my_requests': {
      const filter = { citizenId: user._id };
      if (args.status) filter.status = args.status;
      if (args.wasteCategory) filter.wasteCategory = args.wasteCategory;
      const items = await WasteRequest.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
      return {
        count: items.length,
        requests: items.map((r) => ({
          requestId: r.requestId,
          wasteCategory: r.wasteCategory,
          area: r.area,
          address: r.address,
          priority: r.priority,
          status: r.status,
          scheduledDate: r.scheduledDate,
          createdAt: r.createdAt,
        })),
      };
    }

    case 'get_request_details': {
      const reqDoc = await resolveRequestByIdentifier(args.requestId);
      if (!reqDoc) return { error: `Request ${args.requestId} not found.` };
      if (String(reqDoc.citizenId) !== String(user._id)) {
        throw new AppError('You can only view your own waste requests.', 403);
      }
      const [assignment, collection] = await Promise.all([
        Assignment.findOne({ requestId: reqDoc._id })
          .sort({ createdAt: -1 })
          .populate({ path: 'workerId', populate: { path: 'userId', select: 'name phone' } })
          .lean(),
        Collection.findOne({ requestId: reqDoc._id }).lean(),
      ]);
      return {
        requestId: reqDoc.requestId,
        wasteCategory: reqDoc.wasteCategory,
        status: reqDoc.status,
        priority: reqDoc.priority,
        address: reqDoc.address,
        area: reqDoc.area,
        description: reqDoc.description,
        scheduledDate: reqDoc.scheduledDate,
        assignedWorker: assignment?.workerId?.userId?.name || null,
        collection: collection
          ? {
              collectionId: collection.collectionId,
              collectedWeight: collection.collectedWeight,
              disposalMethod: collection.disposalMethod,
              collectionDate: collection.collectionDate,
            }
          : null,
      };
    }

    case 'create_waste_request': {
      const area = args.area || user.area || 'Labbipet';
      const coords = AREA_COORDS[area] || AREA_COORDS.Labbipet;
      const latitude = Number(args.latitude ?? coords.lat);
      const longitude = Number(args.longitude ?? coords.lng);
      const requestId = await generateNextId(WasteRequest, 'requestId', 'REQ', 5);

      const created = await WasteRequest.create({
        requestId,
        citizenId: user._id,
        wasteCategory: args.wasteCategory,
        description: args.description,
        address: args.address || user.address || `${area}, Vijayawada`,
        area,
        latitude,
        longitude,
        priority: args.priority || 'Medium',
        status: 'Pending',
      });

      await createNotification({
        userId: user._id,
        requestId: created._id,
        title: 'Waste Pickup Request Submitted',
        message: `Your request ${created.requestId} (${created.wasteCategory}) in ${created.area} is Pending review.`,
        type: 'Request',
      });
      await notifyAdmins({
        requestId: created._id,
        title: `New Waste Request: ${created.requestId}`,
        message: `${user.name} submitted a ${created.priority} ${created.wasteCategory} request in ${created.area}.`,
        type: 'Request',
      });

      return {
        _id: created._id,
        requestId: created.requestId,
        status: created.status,
        wasteCategory: created.wasteCategory,
        area: created.area,
        priority: created.priority,
      };
    }

    case 'cancel_my_request': {
      const reqDoc = await resolveRequestByIdentifier(args.requestId);
      if (!reqDoc) return { error: `Request ${args.requestId} not found.` };
      if (String(reqDoc.citizenId) !== String(user._id)) {
        throw new AppError('You can only cancel your own waste requests.', 403);
      }
      if (!['Pending', 'Assigned'].includes(reqDoc.status)) {
        return { error: `Cannot cancel request with status "${reqDoc.status}".` };
      }
      reqDoc.status = 'Cancelled';
      await reqDoc.save();
      await Assignment.updateMany(
        { requestId: reqDoc._id, status: { $in: ['Assigned', 'Accepted'] } },
        { $set: { status: 'Cancelled' } }
      );
      await createNotification({
        userId: user._id,
        requestId: reqDoc._id,
        title: 'Waste Request Cancelled',
        message: `Your waste request ${reqDoc.requestId} has been cancelled.`,
        type: 'Request',
      });
      return { requestId: reqDoc.requestId, status: 'Cancelled' };
    }

    case 'get_my_collections': {
      const myReqs = await WasteRequest.find({ citizenId: user._id }).select('_id').lean();
      const cols = await Collection.find({ requestId: { $in: myReqs.map((r) => r._id) } })
        .populate('requestId', 'requestId area wasteCategory')
        .sort({ collectionDate: -1 })
        .limit(limit)
        .lean();
      return {
        count: cols.length,
        collections: cols.map((c) => ({
          collectionId: c.collectionId,
          requestId: c.requestId?.requestId,
          wasteCategory: c.wasteCategory,
          collectedWeight: c.collectedWeight,
          disposalMethod: c.disposalMethod,
          collectionDate: c.collectionDate,
        })),
      };
    }

    // --- WORKER ---
    case 'get_my_tasks': {
      const worker = await Worker.findOne({ userId: user._id }).lean();
      if (!worker) throw new AppError('Worker profile not found.', 404);
      const filter = { workerId: worker._id };
      if (args.status) filter.status = args.status;
      const tasks = await Assignment.find(filter)
        .populate({
          path: 'requestId',
          populate: { path: 'citizenId', select: 'name phone' },
        })
        .sort({ scheduledDate: 1 })
        .limit(limit)
        .lean();
      return {
        workerId: worker.workerId,
        availability: worker.availability,
        count: tasks.length,
        tasks: tasks.map((t) => ({
          assignmentId: t.assignmentId,
          requestId: t.requestId?.requestId,
          wasteCategory: t.requestId?.wasteCategory,
          priority: t.requestId?.priority,
          area: t.requestId?.area,
          address: t.requestId?.address,
          citizenName: t.requestId?.citizenId?.name,
          status: t.status,
          scheduledDate: t.scheduledDate,
        })),
      };
    }

    case 'update_my_availability': {
      const worker = await Worker.findOne({ userId: user._id });
      if (!worker) throw new AppError('Worker profile not found.', 404);
      if (!['Available', 'Busy', 'Off Duty'].includes(args.availability)) {
        return { error: 'Availability must be Available, Busy, or Off Duty.' };
      }
      worker.availability = args.availability;
      await worker.save();
      return { workerId: worker.workerId, availability: worker.availability };
    }

    case 'accept_task':
    case 'start_collection': {
      const worker = await Worker.findOne({ userId: user._id });
      if (!worker) throw new AppError('Worker profile not found.', 404);
      const reqDoc = await resolveRequestByIdentifier(args.requestId);
      if (!reqDoc) return { error: `Request ${args.requestId} not found.` };

      const assignment = await Assignment.findOne({
        requestId: reqDoc._id,
        workerId: worker._id,
        status: { $ne: 'Cancelled' },
      });
      if (!assignment) {
        throw new AppError('This request is not assigned to you.', 403);
      }

      const targetStatus = name === 'accept_task' ? 'Accepted' : 'In Progress';
      const requiredPrev = name === 'accept_task' ? 'Assigned' : 'Accepted';
      if (reqDoc.status !== requiredPrev) {
        return { error: `Request ${reqDoc.requestId} is "${reqDoc.status}", expected "${requiredPrev}".` };
      }

      reqDoc.status = targetStatus;
      assignment.status = targetStatus;
      await reqDoc.save();
      await assignment.save();

      if (targetStatus === 'In Progress') {
        worker.availability = 'Busy';
        await worker.save();
      }

      await createNotification({
        userId: reqDoc.citizenId,
        requestId: reqDoc._id,
        title: targetStatus === 'Accepted' ? 'Assignment Accepted' : 'Collection Started',
        message: `Your request ${reqDoc.requestId} is now ${targetStatus}.`,
        type: 'Request',
      });

      return { requestId: reqDoc.requestId, status: targetStatus };
    }

    case 'complete_collection': {
      const worker = await Worker.findOne({ userId: user._id });
      if (!worker) throw new AppError('Worker profile not found.', 404);
      const reqDoc = await resolveRequestByIdentifier(args.requestId);
      if (!reqDoc) return { error: `Request ${args.requestId} not found.` };
      if (!['Accepted', 'In Progress'].includes(reqDoc.status)) {
        return { error: `Request ${reqDoc.requestId} must be Accepted or In Progress (current: ${reqDoc.status}).` };
      }

      const assignment = await Assignment.findOne({
        requestId: reqDoc._id,
        workerId: worker._id,
        status: { $in: ['Assigned', 'Accepted', 'In Progress'] },
      });
      if (!assignment) {
        throw new AppError('You are not assigned to this request.', 403);
      }

      const bin = args.binCode ? await resolveBinByIdentifier(args.binCode) : null;
      const collectionId = await generateNextId(Collection, 'collectionId', 'COL', 5);
      const weight = Number(args.collectedWeight);
      if (!Number.isFinite(weight) || weight <= 0) {
        return { error: 'collectedWeight must be greater than 0.' };
      }

      await runWithTransaction(async (session) => {
        await Collection.create(
          [
            {
              collectionId,
              requestId: reqDoc._id,
              workerId: worker._id,
              binId: bin ? bin._id : null,
              wasteCategory: reqDoc.wasteCategory,
              collectedWeight: weight,
              disposalMethod: args.disposalMethod || 'Recycling',
              collectionDate: new Date(),
              remarks: args.remarks || 'Logged via EcoTrack AI Assistant',
            },
          ],
          session ? { session } : {}
        );
        reqDoc.status = 'Completed';
        await reqDoc.save({ session });
        assignment.status = 'Completed';
        await assignment.save({ session });
        worker.completedAssignments += 1;
        worker.availability = 'Available';
        await worker.save({ session });
      });

      await createNotification({
        userId: reqDoc.citizenId,
        requestId: reqDoc._id,
        title: `Collection Completed: ${reqDoc.requestId}`,
        message: `Your ${reqDoc.wasteCategory} waste (${weight} kg) was collected and sent to ${args.disposalMethod || 'Recycling'}.`,
        type: 'Collection',
      });
      await notifyAdmins({
        requestId: reqDoc._id,
        title: `Collection Logged: ${collectionId}`,
        message: `${reqDoc.requestId} (${weight} kg) completed by ${worker.workerId}.`,
        type: 'Collection',
      });

      return {
        collectionId,
        requestId: reqDoc.requestId,
        collectedWeight: weight,
        status: 'Completed',
      };
    }

    case 'get_my_completed_collections': {
      const worker = await Worker.findOne({ userId: user._id }).lean();
      if (!worker) throw new AppError('Worker profile not found.', 404);
      const cols = await Collection.find({ workerId: worker._id })
        .populate('requestId', 'requestId area')
        .sort({ collectionDate: -1 })
        .limit(limit)
        .lean();
      return {
        count: cols.length,
        collections: cols.map((c) => ({
          collectionId: c.collectionId,
          requestId: c.requestId?.requestId,
          area: c.requestId?.area,
          wasteCategory: c.wasteCategory,
          collectedWeight: c.collectedWeight,
          disposalMethod: c.disposalMethod,
          collectionDate: c.collectionDate,
        })),
      };
    }

    case 'empty_bin': {
      const bin = await resolveBinByIdentifier(args.binIdentifier);
      if (!bin) return { error: `Bin ${args.binIdentifier} not found.` };
      bin.currentFillPercentage = 0;
      bin.lastUpdated = new Date();
      await bin.save();
      return { binCode: bin.binCode, currentFillPercentage: 0, status: bin.status };
    }

    // --- ADMIN ---
    case 'get_analytics_overview': {
      const areaMatch = args.area ? { area: args.area } : {};
      const [
        totalCitizens,
        totalWorkers,
        reqStats,
        colStats,
        overflowingBins,
        binsNeedingCollection,
      ] = await Promise.all([
        User.countDocuments({ role: 'CITIZEN' }),
        Worker.countDocuments(),
        WasteRequest.aggregate([
          { $match: areaMatch },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Collection.aggregate([
          {
            $group: {
              _id: null,
              totalWeightKg: { $sum: '$collectedWeight' },
              totalCollections: { $sum: 1 },
            },
          },
        ]),
        WasteBin.countDocuments({ ...areaMatch, status: 'Overflowing' }),
        WasteBin.countDocuments({ ...areaMatch, currentFillPercentage: { $gte: 70 } }),
      ]);
      const byStatus = Object.fromEntries(reqStats.map((s) => [s._id, s.count]));
      const totalRequests = Object.values(byStatus).reduce((a, b) => a + b, 0);
      const completed = byStatus.Completed || 0;
      return {
        totalCitizens,
        totalWorkers,
        totalRequests,
        byStatus,
        totalCollectedWeightKg: Number((colStats[0]?.totalWeightKg || 0).toFixed(2)),
        totalCollections: colStats[0]?.totalCollections || 0,
        completionPercentage: totalRequests ? Number(((completed / totalRequests) * 100).toFixed(1)) : 0,
        overflowingBins,
        binsNeedingCollection,
      };
    }

    case 'get_area_analytics': {
      const areas = await WasteRequest.aggregate([
        {
          $group: {
            _id: '$area',
            totalRequests: { $sum: 1 },
            pendingRequests: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
            completedRequests: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
          },
        },
        { $sort: { totalRequests: -1 } },
      ]);
      return { areas };
    }

    case 'get_worker_analytics': {
      const workers = await Worker.find({})
        .populate('userId', 'name')
        .sort({ completedAssignments: -1 })
        .limit(limit)
        .lean();
      return {
        workers: workers.map((w) => ({
          workerId: w.workerId,
          name: w.userId?.name,
          assignedArea: w.assignedArea,
          availability: w.availability,
          completedAssignments: w.completedAssignments,
          totalAssignments: w.totalAssignments,
        })),
      };
    }

    case 'list_requests': {
      const filter = {};
      if (args.status) filter.status = args.status;
      if (args.priority) filter.priority = args.priority;
      if (args.area) filter.area = new RegExp(`^${String(args.area).trim()}$`, 'i');
      if (args.wasteCategory) filter.wasteCategory = args.wasteCategory;
      if (args.search) {
        const rx = new RegExp(String(args.search).trim(), 'i');
        filter.$or = [{ requestId: rx }, { address: rx }, { description: rx }];
      }
      const items = await WasteRequest.find(filter)
        .populate('citizenId', 'name email')
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
      return {
        count: items.length,
        requests: items.map((r) => ({
          requestId: r.requestId,
          citizen: r.citizenId?.name,
          wasteCategory: r.wasteCategory,
          priority: r.priority,
          status: r.status,
          area: r.area,
          address: r.address,
        })),
      };
    }

    case 'assign_worker': {
      const reqDoc = await resolveRequestByIdentifier(args.requestId);
      if (!reqDoc) return { error: `Request ${args.requestId} not found.` };
      if (!['Pending', 'Assigned'].includes(reqDoc.status)) {
        return { error: `Request ${reqDoc.requestId} is "${reqDoc.status}" and cannot be assigned.` };
      }
      const worker = await resolveWorkerByIdentifier(args.workerIdentifier);
      if (!worker) return { error: `Worker "${args.workerIdentifier}" not found.` };
      if (!worker.userId?.isActive) return { error: 'Worker account is inactive.' };

      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const scheduledDate = new Date(args.scheduledDate || tomorrow);
      const assignmentId = await generateNextId(Assignment, 'assignmentId', 'ASN', 5);

      await runWithTransaction(async (session) => {
        await Assignment.updateMany(
          { requestId: reqDoc._id, status: { $in: ['Assigned', 'Accepted'] } },
          { $set: { status: 'Cancelled' } },
          session ? { session } : {}
        );
        await Assignment.create(
          [
            {
              assignmentId,
              requestId: reqDoc._id,
              workerId: worker._id,
              assignedBy: user._id,
              assignedDate: new Date(),
              scheduledDate,
              status: 'Assigned',
              remarks: args.remarks || 'Assigned via EcoTrack AI Assistant',
            },
          ],
          session ? { session } : {}
        );
        reqDoc.status = 'Assigned';
        reqDoc.scheduledDate = scheduledDate;
        await reqDoc.save({ session });
        worker.totalAssignments += 1;
        await worker.save({ session });
      });

      await createNotification({
        userId: worker.userId._id,
        requestId: reqDoc._id,
        title: `New Collection Assigned: ${reqDoc.requestId}`,
        message: `Assigned ${reqDoc.requestId} (${reqDoc.wasteCategory}) in ${reqDoc.area}.`,
        type: 'Assignment',
      });
      await createNotification({
        userId: reqDoc.citizenId,
        requestId: reqDoc._id,
        title: 'Worker Assigned to Your Request',
        message: `${worker.userId.name} was assigned to ${reqDoc.requestId}.`,
        type: 'Assignment',
      });

      return {
        assignmentId,
        requestId: reqDoc.requestId,
        workerId: worker.workerId,
        workerName: worker.userId.name,
        scheduledDate: scheduledDate.toISOString().slice(0, 10),
      };
    }

    case 'reject_request': {
      const reqDoc = await resolveRequestByIdentifier(args.requestId);
      if (!reqDoc) return { error: `Request ${args.requestId} not found.` };
      if (reqDoc.status !== 'Pending') {
        return { error: `Only Pending requests can be rejected (current: ${reqDoc.status}).` };
      }
      reqDoc.status = 'Rejected';
      reqDoc.rejectionReason = args.reason || 'Rejected by administrator';
      await reqDoc.save();
      await createNotification({
        userId: reqDoc.citizenId,
        requestId: reqDoc._id,
        title: 'Waste Request Rejected',
        message: `Your request ${reqDoc.requestId} was rejected: ${reqDoc.rejectionReason}`,
        type: 'Request',
      });
      return { requestId: reqDoc.requestId, status: 'Rejected' };
    }

    case 'list_workers': {
      const filter = {};
      if (args.assignedArea) filter.assignedArea = new RegExp(`^${String(args.assignedArea).trim()}$`, 'i');
      if (args.availability) filter.availability = args.availability;
      const workers = await Worker.find(filter)
        .populate('userId', 'name email isActive')
        .limit(limit)
        .lean();
      return {
        count: workers.length,
        workers: workers.map((w) => ({
          workerId: w.workerId,
          name: w.userId?.name,
          assignedArea: w.assignedArea,
          availability: w.availability,
          vehicleType: w.vehicleType,
          vehicleNumber: w.vehicleNumber,
        })),
      };
    }

    case 'create_worker': {
      const dup = await User.findOne({ email: String(args.email).toLowerCase() });
      if (dup) return { error: `Email ${args.email} already exists.` };
      const userId = await generateNextId(User, 'userId', 'USR', 4);
      const workerId = await generateNextId(Worker, 'workerId', 'WRK', 4);
      const employeeCode = await generateNextId(Worker, 'employeeCode', 'EMP-', 4);

      await runWithTransaction(async (session) => {
        const createdUsers = await User.create(
          [
            {
              userId,
              name: args.name,
              email: String(args.email).toLowerCase(),
              password: args.password,
              phone: args.phone || '',
              address: `${args.assignedArea}, Vijayawada`,
              area: args.assignedArea,
              role: 'WORKER',
              isActive: true,
            },
          ],
          session ? { session } : {}
        );
        await Worker.create(
          [
            {
              userId: createdUsers[0]._id,
              workerId,
              employeeCode,
              assignedArea: args.assignedArea,
              vehicleType: args.vehicleType || 'Van',
              vehicleNumber: args.vehicleNumber || '',
              dailyCapacityKg: Number(args.dailyCapacityKg) || 250,
              contactNumber: args.phone || '',
            },
          ],
          session ? { session } : {}
        );
      });

      return { userId, workerId, employeeCode, name: args.name, assignedArea: args.assignedArea };
    }

    case 'list_users': {
      const filter = {};
      if (args.role) filter.role = String(args.role).toUpperCase();
      if (args.isActive !== undefined) filter.isActive = Boolean(args.isActive);
      if (args.search) {
        const rx = new RegExp(String(args.search).trim(), 'i');
        filter.$or = [{ name: rx }, { email: rx }, { userId: rx }];
      }
      const users = await User.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
      return {
        count: users.length,
        users: users.map((u) => ({
          userId: u.userId,
          name: u.name,
          email: u.email,
          role: u.role,
          area: u.area,
          isActive: u.isActive,
        })),
      };
    }

    case 'toggle_user_status': {
      const identifier = String(args.userIdentifier || '').trim();
      const target = await User.findOne({
        $or: [{ userId: identifier.toUpperCase() }, { email: identifier.toLowerCase() }],
      });
      if (!target) return { error: `User "${identifier}" not found.` };
      if (!args.isActive && String(target._id) === String(user._id)) {
        return { error: 'Administrators cannot deactivate their own account.' };
      }
      target.isActive = Boolean(args.isActive);
      await target.save();
      return { userId: target.userId, email: target.email, isActive: target.isActive };
    }

    case 'register_smart_bin': {
      const area = args.area || 'Labbipet';
      const coords = AREA_COORDS[area] || AREA_COORDS.Labbipet;
      const binId = await generateNextId(WasteBin, 'binId', 'BIN', 4);
      const binCode = await generateNextId(WasteBin, 'binCode', 'VJA-BIN-', 4);
      const fillPct = Number(args.currentFillPercentage ?? 0);
      const bin = await WasteBin.create({
        binId,
        binCode,
        locationName: args.locationName,
        area,
        address: args.locationName,
        latitude: Number(args.latitude ?? coords.lat),
        longitude: Number(args.longitude ?? coords.lng),
        capacity: Number(args.capacity) || 250,
        currentFillPercentage: fillPct,
        wasteCategory: args.wasteCategory || 'General',
        status: computeBinStatus(fillPct),
        lastUpdated: new Date(),
      });
      return { binId: bin.binId, binCode: bin.binCode, status: bin.status, area: bin.area };
    }

    case 'simulate_bins': {
      return simulateBinTick({
        maxDelta: Math.min(30, Math.max(1, Number(args.maxDelta) || 10)),
      });
    }

    case 'list_collections': {
      const filter = {};
      if (args.wasteCategory) filter.wasteCategory = args.wasteCategory;
      if (args.disposalMethod) filter.disposalMethod = args.disposalMethod;
      const cols = await Collection.find(filter)
        .populate('requestId', 'requestId area')
        .sort({ collectionDate: -1 })
        .limit(limit)
        .lean();
      return {
        count: cols.length,
        collections: cols.map((c) => ({
          collectionId: c.collectionId,
          requestId: c.requestId?.requestId,
          area: c.requestId?.area,
          wasteCategory: c.wasteCategory,
          collectedWeight: c.collectedWeight,
          disposalMethod: c.disposalMethod,
        })),
      };
    }

    default:
      throw new AppError(`Unknown tool "${name}".`, 400);
  }
};

// =========================================================================
// Gemini API Caller with Model Fallback & Function-Calling Loop
// =========================================================================
const callGemini = async (contents, tools, systemInstruction) => {
  if (!env.geminiApiKey) {
    throw new AppError('GEMINI_API_KEY is not configured on the server.', 503);
  }

  let lastError = null;
  for (const model of MODEL_FALLBACKS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      env.geminiApiKey
    )}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        tools: [{ functionDeclarations: tools }],
      }),
    });

    if (response.ok) {
      const json = await response.json();
      return { model, json };
    }

    const errText = await response.text();
    lastError = { status: response.status, body: errText };
    if (![429, 503, 404].includes(response.status)) {
      break;
    }
  }

  throw new AppError(
    `AI service temporarily unavailable (${lastError?.status || 'error'}). Please retry shortly.`,
    503
  );
};

const buildSystemInstruction = (user, workerProfile) => {
  const roleScope =
    user.role === 'ADMIN'
      ? 'You have FULL MUNICIPAL ADMIN access across all users, workers, requests, assignments, smart bins, collections, and analytics.'
      : user.role === 'WORKER'
      ? `You have WORKER portal access scoped strictly to ${workerProfile?.workerId || 'this worker'} (${workerProfile?.assignedArea || user.area}). You can view your assigned tasks, update availability, accept tasks, start collections, log completed collections, and empty bins. You CANNOT access admin tools or other workers' tasks.`
      : `You have CITIZEN portal access scoped strictly to ${user.name} (${user.userId}). You can submit new waste requests, inspect/cancel your own requests, view your collection history, check nearby smart bins, and manage your notifications/profile. You CANNOT access admin or worker endpoints or other citizens' records.`;

  return [
    'You are the EcoTrack AI Assistant for the Smart Waste Management System.',
    `Current Authenticated User: ${user.name} | Role: ${user.role} | UserID: ${user.userId} | Area: ${user.area}.`,
    roleScope,
    'Always use your available tools to read real MongoDB records or execute requested actions—never fabricate IDs, counts, weights, or statuses.',
    'If the user asks for an action outside their role permissions, politely explain that Role-Based Access Control (RBAC) restricts that operation to the appropriate role.',
    'Keep answers concise, well-formatted with bullet points, and cite exact IDs (e.g. REQ00501, WRK0004, COL00251, BIN0016) returned by tools.',
  ].join('\n');
};

const runRoleChat = async ({ user, message, history = [] }) => {
  let workerProfile = null;
  if (user.role === 'WORKER') {
    workerProfile = await Worker.findOne({ userId: user._id }).lean();
  }

  const tools = getToolsForRole(user.role);
  const systemInstruction = buildSystemInstruction(user, workerProfile);

  const contents = [];
  for (const h of history.slice(-10)) {
    if (h?.content && (h.role === 'user' || h.role === 'assistant')) {
      contents.push({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(h.content) }],
      });
    }
  }
  contents.push({ role: 'user', parts: [{ text: String(message) }] });

  const actionsExecuted = [];
  let mutated = false;
  let usedModel = env.geminiModel;

  for (let step = 0; step < 5; step++) {
    const { model, json } = await callGemini(contents, tools, systemInstruction);
    usedModel = model;

    const candidate = json?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const fnCalls = parts.filter((p) => p.functionCall);

    if (fnCalls.length === 0) {
      const reply = parts
        .filter((p) => p.text)
        .map((p) => p.text)
        .join('\n')
        .trim();
      return {
        reply: reply || 'Action completed.',
        model: usedModel,
        actionsExecuted,
        mutated,
      };
    }

    contents.push({ role: 'model', parts });

    const fnResponseParts = [];
    for (const part of fnCalls) {
      const { name, args, id } = part.functionCall;
      let toolOutput;
      let ok = true;
      try {
        toolOutput = await executeTool(name, args || {}, user);
        if (MUTATING_TOOLS.has(name) && !toolOutput?.error) {
          mutated = true;
        }
      } catch (err) {
        ok = false;
        toolOutput = { error: err.message, statusCode: err.statusCode || 400 };
      }

      actionsExecuted.push({ tool: name, ok });
      fnResponseParts.push({
        functionResponse: {
          name,
          ...(id ? { id } : {}),
          response: { result: toolOutput },
        },
      });
    }

    contents.push({ role: 'user', parts: fnResponseParts });
  }

  return {
    reply: 'I reached the maximum action steps for this turn. Please ask a follow-up question to continue.',
    model: usedModel,
    actionsExecuted,
    mutated,
  };
};

module.exports = {
  runRoleChat,
  executeTool,
  getToolsForRole,
};
