const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const mongoose = require('mongoose');

const { connectDB } = require('../config/db');
const User = require('../models/User');
const { SYNTHETIC_PLACEHOLDER_HASH } = require('../models/User');
const Worker = require('../models/Worker');
const WasteBin = require('../models/WasteBin');
const { computeBinStatus } = require('../models/WasteBin');
const WasteRequest = require('../models/WasteRequest');
const Assignment = require('../models/Assignment');
const Collection = require('../models/Collection');
const Notification = require('../models/Notification');

const DATA_DIR = path.resolve(__dirname, '../data');

const readCsv = (filename) => {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`CSV file not found: ${filePath}`);
  }
  const content = fs.readFileSync(filePath, 'utf8');
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  });
};

const parseNumber = (val, fieldName) => {
  const num = Number(val);
  if (val === '' || val === null || val === undefined || Number.isNaN(num)) {
    throw new Error(`Invalid numeric value for ${fieldName}: "${val}"`);
  }
  return num;
};

const parseDate = (val, fieldName) => {
  if (!val) throw new Error(`Missing date for ${fieldName}`);
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid date for ${fieldName}: "${val}"`);
  }
  return d;
};

const parseBoolean = (val) => {
  if (typeof val === 'boolean') return val;
  const normalized = String(val).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error(`Invalid boolean value: "${val}"`);
};

const normalizeRole = (role) => {
  const upper = String(role || '').trim().toUpperCase();
  if (!['ADMIN', 'CITIZEN', 'WORKER'].includes(upper)) {
    throw new Error(`Invalid user role: "${role}"`);
  }
  return upper;
};

const importAllDatasets = async ({ logger = console } = {}) => {
  const summary = {
    users: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, errors: [] },
    workers: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, errors: [] },
    wasteBins: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, statusNormalized: 0, errors: [] },
    wasteRequests: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, errors: [] },
    assignments: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, errors: [] },
    collections: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, errors: [] },
    notifications: { total: 0, inserted: 0, skippedDuplicate: 0, invalid: 0, errors: [] },
  };

  // Maps from business CSV ID -> MongoDB ObjectId
  const userMap = new Map();
  const workerMap = new Map();
  const binMap = new Map();
  const requestMap = new Map();

  const existingUsers = await User.find({}).select('_id userId').lean();
  existingUsers.forEach((u) => userMap.set(u.userId, u._id));

  // 1. Import Users
  const usersRows = readCsv('users.csv');
  summary.users.total = usersRows.length;
  const seenUserIds = new Set();

  for (let i = 0; i < usersRows.length; i++) {
    const row = usersRows[i];
    try {
      if (!row.user_id || !row.email || !row.full_name) {
        throw new Error('Missing required user fields');
      }
      if (seenUserIds.has(row.user_id) || userMap.has(row.user_id)) {
        summary.users.skippedDuplicate += 1;
        continue;
      }
      seenUserIds.add(row.user_id);

      const passwordHash = row.password_hash || SYNTHETIC_PLACEHOLDER_HASH;
      const isPlaceholder = passwordHash === SYNTHETIC_PLACEHOLDER_HASH;

      const userDoc = await User.create({
        userId: row.user_id,
        name: row.full_name,
        email: row.email.toLowerCase(),
        phone: row.phone || '',
        password: passwordHash,
        isPlaceholderPassword: isPlaceholder,
        role: normalizeRole(row.role),
        address: row.address || '',
        area: row.area || 'Labbipet',
        isActive: String(row.account_status).toLowerCase() === 'active',
        createdAt: parseDate(row.created_at, 'users.created_at'),
      });

      userMap.set(userDoc.userId, userDoc._id);
      summary.users.inserted += 1;
    } catch (err) {
      summary.users.invalid += 1;
      summary.users.errors.push(`Row ${i + 2} (${row.user_id}): ${err.message}`);
    }
  }

  // 2. Import Workers
  const existingWorkers = await Worker.find({}).select('_id workerId').lean();
  existingWorkers.forEach((w) => workerMap.set(w.workerId, w._id));

  const workersRows = readCsv('workers.csv');
  summary.workers.total = workersRows.length;
  const seenWorkerIds = new Set();

  for (let i = 0; i < workersRows.length; i++) {
    const row = workersRows[i];
    try {
      if (seenWorkerIds.has(row.worker_id) || workerMap.has(row.worker_id)) {
        summary.workers.skippedDuplicate += 1;
        continue;
      }
      seenWorkerIds.add(row.worker_id);

      const userObjectId = userMap.get(row.user_id);
      if (!userObjectId) {
        throw new Error(`Referenced user_id "${row.user_id}" not found`);
      }

      const userRecord = await User.findById(userObjectId).select('phone').lean();

      const workerDoc = await Worker.create({
        workerId: row.worker_id,
        userId: userObjectId,
        employeeCode: row.employee_code,
        assignedArea: row.assigned_area,
        vehicleNumber: row.vehicle_number || '',
        vehicleType: row.vehicle_type || 'Van',
        availability: row.availability || 'Available',
        dailyCapacityKg: parseNumber(row.daily_capacity_kg, 'daily_capacity_kg'),
        contactNumber: userRecord?.phone || '',
        joiningDate: parseDate(row.joining_date, 'joining_date'),
      });

      workerMap.set(workerDoc.workerId, workerDoc._id);
      summary.workers.inserted += 1;
    } catch (err) {
      summary.workers.invalid += 1;
      summary.workers.errors.push(`Row ${i + 2} (${row.worker_id}): ${err.message}`);
    }
  }

  // 3. Import Waste Bins
  const existingBins = await WasteBin.find({}).select('_id binId').lean();
  existingBins.forEach((b) => binMap.set(b.binId, b._id));

  const binsRows = readCsv('waste_bins.csv');
  summary.wasteBins.total = binsRows.length;
  const seenBinIds = new Set();

  for (let i = 0; i < binsRows.length; i++) {
    const row = binsRows[i];
    try {
      if (seenBinIds.has(row.bin_id) || binMap.has(row.bin_id)) {
        summary.wasteBins.skippedDuplicate += 1;
        continue;
      }
      seenBinIds.add(row.bin_id);

      const fillPct = parseNumber(row.current_fill_percentage, 'current_fill_percentage');
      const normalizedStatus = computeBinStatus(fillPct);
      if (row.status && row.status !== normalizedStatus) {
        summary.wasteBins.statusNormalized += 1;
      }

      const binDoc = await WasteBin.create({
        binId: row.bin_id,
        binCode: row.bin_code,
        locationName: row.address || `${row.area} Smart Bin`,
        area: row.area,
        address: row.address || '',
        latitude: parseNumber(row.latitude, 'latitude'),
        longitude: parseNumber(row.longitude, 'longitude'),
        capacity: parseNumber(row.capacity_kg, 'capacity_kg'),
        currentFillPercentage: fillPct,
        wasteCategory: row.bin_type || 'General',
        status: normalizedStatus,
        lastUpdated: parseDate(row.last_updated, 'last_updated'),
      });

      binMap.set(binDoc.binId, binDoc._id);
      summary.wasteBins.inserted += 1;
    } catch (err) {
      summary.wasteBins.invalid += 1;
      summary.wasteBins.errors.push(`Row ${i + 2} (${row.bin_id}): ${err.message}`);
    }
  }

  // 4. Import Waste Requests
  const existingRequests = await WasteRequest.find({}).select('_id requestId').lean();
  existingRequests.forEach((r) => requestMap.set(r.requestId, r._id));

  const requestRows = readCsv('waste_requests.csv');
  summary.wasteRequests.total = requestRows.length;
  const seenRequestIds = new Set();

  for (let i = 0; i < requestRows.length; i++) {
    const row = requestRows[i];
    try {
      if (seenRequestIds.has(row.request_id) || requestMap.has(row.request_id)) {
        summary.wasteRequests.skippedDuplicate += 1;
        continue;
      }
      seenRequestIds.add(row.request_id);

      const citizenObjectId = userMap.get(row.user_id);
      if (!citizenObjectId) {
        throw new Error(`Referenced user_id "${row.user_id}" not found`);
      }

      const reqDoc = await WasteRequest.create({
        requestId: row.request_id,
        citizenId: citizenObjectId,
        wasteCategory: row.waste_type,
        description: row.description,
        imageUrl: row.image_url || '',
        address: row.address,
        area: row.area,
        latitude: parseNumber(row.latitude, 'latitude'),
        longitude: parseNumber(row.longitude, 'longitude'),
        priority: row.priority || 'Medium',
        status: row.status || 'Pending',
        createdAt: parseDate(row.created_at, 'waste_requests.created_at'),
      });

      requestMap.set(reqDoc.requestId, reqDoc._id);
      summary.wasteRequests.inserted += 1;
    } catch (err) {
      summary.wasteRequests.invalid += 1;
      summary.wasteRequests.errors.push(`Row ${i + 2} (${row.request_id}): ${err.message}`);
    }
  }

  // 5. Import Assignments
  const existingAssignments = new Set(
    (await Assignment.find({}).select('assignmentId').lean()).map((a) => a.assignmentId)
  );
  const assignmentRows = readCsv('assignments.csv');
  summary.assignments.total = assignmentRows.length;
  const seenAssignmentIds = new Set();
  const workerAssignmentCounts = new Map();

  for (let i = 0; i < assignmentRows.length; i++) {
    const row = assignmentRows[i];
    try {
      if (seenAssignmentIds.has(row.assignment_id) || existingAssignments.has(row.assignment_id)) {
        summary.assignments.skippedDuplicate += 1;
        continue;
      }
      seenAssignmentIds.add(row.assignment_id);

      const requestObjectId = requestMap.get(row.request_id);
      const workerObjectId = workerMap.get(row.worker_id);
      const assignedByObjectId = userMap.get(row.assigned_by);

      if (!requestObjectId) throw new Error(`Referenced request_id "${row.request_id}" not found`);
      if (!workerObjectId) throw new Error(`Referenced worker_id "${row.worker_id}" not found`);
      if (!assignedByObjectId) throw new Error(`Referenced assigned_by "${row.assigned_by}" not found`);

      const scheduledDate = parseDate(row.scheduled_date, 'scheduled_date');

      await Assignment.create({
        assignmentId: row.assignment_id,
        requestId: requestObjectId,
        workerId: workerObjectId,
        assignedBy: assignedByObjectId,
        assignedDate: parseDate(row.assigned_date, 'assigned_date'),
        scheduledDate,
        status: row.assignment_status,
        remarks: row.remarks || '',
      });

      // Sync scheduledDate onto WasteRequest
      await WasteRequest.updateOne({ _id: requestObjectId }, { $set: { scheduledDate } });

      const prev = workerAssignmentCounts.get(String(workerObjectId)) || { total: 0, completed: 0 };
      prev.total += 1;
      if (row.assignment_status === 'Completed') prev.completed += 1;
      workerAssignmentCounts.set(String(workerObjectId), prev);

      summary.assignments.inserted += 1;
    } catch (err) {
      summary.assignments.invalid += 1;
      summary.assignments.errors.push(`Row ${i + 2} (${row.assignment_id}): ${err.message}`);
    }
  }

  for (const [workerObjectId, counts] of workerAssignmentCounts.entries()) {
    await Worker.updateOne(
      { _id: workerObjectId },
      { $inc: { totalAssignments: counts.total, completedAssignments: counts.completed } }
    );
  }

  // 6. Import Collections
  const existingCollections = new Set(
    (await Collection.find({}).select('collectionId').lean()).map((c) => c.collectionId)
  );
  const collectionRows = readCsv('collections.csv');
  summary.collections.total = collectionRows.length;
  const seenCollectionIds = new Set();

  for (let i = 0; i < collectionRows.length; i++) {
    const row = collectionRows[i];
    try {
      if (seenCollectionIds.has(row.collection_id) || existingCollections.has(row.collection_id)) {
        summary.collections.skippedDuplicate += 1;
        continue;
      }
      seenCollectionIds.add(row.collection_id);

      const requestObjectId = requestMap.get(row.request_id);
      const workerObjectId = workerMap.get(row.worker_id);
      const binObjectId = row.bin_id ? binMap.get(row.bin_id) : null;

      if (!requestObjectId) throw new Error(`Referenced request_id "${row.request_id}" not found`);
      if (!workerObjectId) throw new Error(`Referenced worker_id "${row.worker_id}" not found`);
      if (row.bin_id && !binObjectId) throw new Error(`Referenced bin_id "${row.bin_id}" not found`);

      await Collection.create({
        collectionId: row.collection_id,
        requestId: requestObjectId,
        workerId: workerObjectId,
        binId: binObjectId,
        wasteCategory: row.waste_type,
        collectedWeight: parseNumber(row.collected_weight_kg, 'collected_weight_kg'),
        collectionDate: parseDate(row.collection_date, 'collection_date'),
        disposalMethod: row.disposal_method || 'Recycling',
        completionImage: row.completion_image_url || '',
        remarks: `Imported from CSV (${row.collection_status || 'Completed'})`,
      });

      summary.collections.inserted += 1;
    } catch (err) {
      summary.collections.invalid += 1;
      summary.collections.errors.push(`Row ${i + 2} (${row.collection_id}): ${err.message}`);
    }
  }

  // 7. Import Notifications
  const existingNotifications = new Set(
    (await Notification.find({}).select('notificationId').lean()).map((n) => n.notificationId)
  );
  const notificationRows = readCsv('notifications.csv');
  summary.notifications.total = notificationRows.length;
  const seenNotificationIds = new Set();

  for (let i = 0; i < notificationRows.length; i++) {
    const row = notificationRows[i];
    try {
      if (seenNotificationIds.has(row.notification_id) || existingNotifications.has(row.notification_id)) {
        summary.notifications.skippedDuplicate += 1;
        continue;
      }
      seenNotificationIds.add(row.notification_id);

      const userObjectId = userMap.get(row.user_id);
      const requestObjectId = row.request_id ? requestMap.get(row.request_id) : null;

      if (!userObjectId) throw new Error(`Referenced user_id "${row.user_id}" not found`);
      if (row.request_id && !requestObjectId) {
        throw new Error(`Referenced request_id "${row.request_id}" not found`);
      }

      await Notification.create({
        notificationId: row.notification_id,
        userId: userObjectId,
        requestId: requestObjectId,
        title: row.title,
        message: row.message,
        type: row.notification_type || 'Request',
        isRead: parseBoolean(row.is_read),
        createdAt: parseDate(row.created_at, 'notifications.created_at'),
      });

      summary.notifications.inserted += 1;
    } catch (err) {
      summary.notifications.invalid += 1;
      summary.notifications.errors.push(`Row ${i + 2} (${row.notification_id}): ${err.message}`);
    }
  }

  const verification = {
    users: await User.countDocuments(),
    workers: await Worker.countDocuments(),
    wasteBins: await WasteBin.countDocuments(),
    wasteRequests: await WasteRequest.countDocuments(),
    assignments: await Assignment.countDocuments(),
    collections: await Collection.countDocuments(),
    notifications: await Notification.countDocuments(),
  };

  if (logger && typeof logger.log === 'function') {
    logger.log('=== EcoTrack CSV Import Summary ===');
    logger.log(JSON.stringify(summary, null, 2));
    logger.log('=== Verified MongoDB Document Counts ===');
    logger.log(JSON.stringify(verification, null, 2));
  }

  return { summary, verification };
};

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      await importAllDatasets({ logger: console });
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('CSV Import Failed:', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { importAllDatasets, readCsv };
