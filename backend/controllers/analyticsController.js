const User = require('../models/User');
const Worker = require('../models/Worker');
const WasteRequest = require('../models/WasteRequest');
const WasteBin = require('../models/WasteBin');
const Collection = require('../models/Collection');
const asyncHandler = require('../utils/asyncHandler');

const buildDateMatch = (field, startDate, endDate) => {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) range.$gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
};

// GET /api/analytics/overview
const getOverview = asyncHandler(async (req, res) => {
  const { startDate, endDate, area } = req.query;
  const reqMatch = {
    ...buildDateMatch('createdAt', startDate, endDate),
    ...(area ? { area } : {}),
  };
  const colMatch = buildDateMatch('collectionDate', startDate, endDate);

  const [
    totalCitizens,
    totalWorkers,
    activeWorkers,
    requestStatusCounts,
    collectionStats,
    binStatusCounts,
    totalBins,
    binsNeedingCollection,
  ] = await Promise.all([
    User.countDocuments({ role: 'CITIZEN' }),
    Worker.countDocuments(),
    Worker.countDocuments({ availability: 'Available' }),
    WasteRequest.aggregate([
      { $match: reqMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Collection.aggregate([
      { $match: colMatch },
      {
        $group: {
          _id: null,
          totalWeightKg: { $sum: '$collectedWeight' },
          totalCollections: { $sum: 1 },
        },
      },
    ]),
    WasteBin.aggregate([
      ...(area ? [{ $match: { area } }] : []),
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    WasteBin.countDocuments(area ? { area } : {}),
    WasteBin.countDocuments({
      ...(area ? { area } : {}),
      currentFillPercentage: { $gte: 70 },
    }),
  ]);

  const statusMap = requestStatusCounts.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  const totalRequests = Object.values(statusMap).reduce((sum, n) => sum + n, 0);
  const completedRequests = statusMap.Completed || 0;
  const pendingRequests = statusMap.Pending || 0;
  const assignedRequests = statusMap.Assigned || 0;
  const acceptedRequests = statusMap.Accepted || 0;
  const inProgressRequests = statusMap['In Progress'] || 0;
  const cancelledRequests = statusMap.Cancelled || 0;
  const rejectedRequests = statusMap.Rejected || 0;

  const completionPercentage =
    totalRequests > 0 ? Number(((completedRequests / totalRequests) * 100).toFixed(1)) : 0;

  const binMap = binStatusCounts.reduce((acc, item) => {
    acc[item._id] = item.count;
    return acc;
  }, {});

  const totalCollectedWeightKg = Number((collectionStats[0]?.totalWeightKg || 0).toFixed(2));
  const totalCollections = collectionStats[0]?.totalCollections || 0;

  res.status(200).json({
    success: true,
    data: {
      totalCitizens,
      totalWorkers,
      activeWorkers,
      totalRequests,
      pendingRequests,
      assignedRequests,
      acceptedRequests,
      inProgressCollections: inProgressRequests,
      completedCollections: totalCollections,
      completedRequests,
      cancelledRequests,
      rejectedRequests,
      totalCollectedWeightKg,
      overflowingBins: binMap.Overflowing || 0,
      fullBins: binMap.Full || 0,
      binsNeedingCollection,
      totalBins,
      requestCompletionPercentage: completionPercentage,
      requestStatusDistribution: [
        'Pending',
        'Assigned',
        'Accepted',
        'In Progress',
        'Completed',
        'Cancelled',
        'Rejected',
      ].map((status) => ({ status, count: statusMap[status] || 0 })),
      binFillDistribution: ['Normal', 'Moderate', 'Almost Full', 'Full', 'Overflowing'].map(
        (status) => ({ status, count: binMap[status] || 0 })
      ),
    },
  });
});

// GET /api/analytics/waste-categories
const getWasteCategories = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const colMatch = buildDateMatch('collectionDate', startDate, endDate);
  const reqMatch = buildDateMatch('createdAt', startDate, endDate);

  const [collectedByCat, requestsByCat] = await Promise.all([
    Collection.aggregate([
      { $match: colMatch },
      {
        $group: {
          _id: '$wasteCategory',
          totalWeightKg: { $sum: '$collectedWeight' },
          collectionsCount: { $sum: 1 },
        },
      },
      { $sort: { totalWeightKg: -1 } },
    ]),
    WasteRequest.aggregate([
      { $match: reqMatch },
      {
        $group: {
          _id: '$wasteCategory',
          requestsCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const reqCountMap = Object.fromEntries(requestsByCat.map((r) => [r._id, r.requestsCount]));
  const categories = ['Organic', 'Plastic', 'Paper', 'E-waste', 'Hazardous', 'General'];
  const colMap = Object.fromEntries(collectedByCat.map((c) => [c._id, c]));

  const data = categories.map((category) => ({
    category,
    totalWeightKg: Number((colMap[category]?.totalWeightKg || 0).toFixed(2)),
    collectionsCount: colMap[category]?.collectionsCount || 0,
    requestsCount: reqCountMap[category] || 0,
  }));

  res.status(200).json({ success: true, data });
});

// GET /api/analytics/monthly
const getMonthlyAnalytics = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const colMatch = buildDateMatch('collectionDate', startDate, endDate);
  const reqMatch = buildDateMatch('createdAt', startDate, endDate);

  const [monthlyCollections, monthlyRequests] = await Promise.all([
    Collection.aggregate([
      { $match: colMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$collectionDate' } },
          totalWeightKg: { $sum: '$collectedWeight' },
          collectionsCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    WasteRequest.aggregate([
      { $match: reqMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          requestsCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const monthSet = new Set([
    ...monthlyCollections.map((m) => m._id),
    ...monthlyRequests.map((m) => m._id),
  ]);
  const colMap = Object.fromEntries(monthlyCollections.map((m) => [m._id, m]));
  const reqMap = Object.fromEntries(monthlyRequests.map((m) => [m._id, m]));

  const data = Array.from(monthSet)
    .sort()
    .map((month) => ({
      month,
      totalWeightKg: Number((colMap[month]?.totalWeightKg || 0).toFixed(2)),
      collectionsCount: colMap[month]?.collectionsCount || 0,
      requestsCount: reqMap[month]?.requestsCount || 0,
    }));

  res.status(200).json({ success: true, data });
});

// GET /api/analytics/areas
const getAreaAnalytics = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const reqMatch = buildDateMatch('createdAt', startDate, endDate);
  const colMatch = buildDateMatch('collectionDate', startDate, endDate);

  const [requestsByArea, collectionsByArea, binsByArea] = await Promise.all([
    WasteRequest.aggregate([
      { $match: reqMatch },
      {
        $group: {
          _id: '$area',
          totalRequests: { $sum: 1 },
          completedRequests: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
          pendingRequests: {
            $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] },
          },
        },
      },
      { $sort: { totalRequests: -1 } },
    ]),
    Collection.aggregate([
      { $match: colMatch },
      {
        $lookup: {
          from: 'wasterequests',
          localField: 'requestId',
          foreignField: '_id',
          as: 'request',
        },
      },
      { $unwind: '$request' },
      {
        $group: {
          _id: '$request.area',
          totalWeightKg: { $sum: '$collectedWeight' },
          collectionsCount: { $sum: 1 },
        },
      },
    ]),
    WasteBin.aggregate([
      {
        $group: {
          _id: '$area',
          totalBins: { $sum: 1 },
          overflowingBins: {
            $sum: { $cond: [{ $eq: ['$status', 'Overflowing'] }, 1, 0] },
          },
          avgFillPercentage: { $avg: '$currentFillPercentage' },
        },
      },
    ]),
  ]);

  const colMap = Object.fromEntries(collectionsByArea.map((c) => [c._id, c]));
  const binMap = Object.fromEntries(binsByArea.map((b) => [b._id, b]));
  const allAreas = new Set([
    ...requestsByArea.map((r) => r._id),
    ...binsByArea.map((b) => b._id),
  ]);
  const reqMap = Object.fromEntries(requestsByArea.map((r) => [r._id, r]));

  const data = Array.from(allAreas)
    .filter(Boolean)
    .map((area) => ({
      area,
      totalRequests: reqMap[area]?.totalRequests || 0,
      completedRequests: reqMap[area]?.completedRequests || 0,
      pendingRequests: reqMap[area]?.pendingRequests || 0,
      totalWeightKg: Number((colMap[area]?.totalWeightKg || 0).toFixed(2)),
      collectionsCount: colMap[area]?.collectionsCount || 0,
      totalBins: binMap[area]?.totalBins || 0,
      overflowingBins: binMap[area]?.overflowingBins || 0,
      avgBinFillPercentage: Number((binMap[area]?.avgFillPercentage || 0).toFixed(1)),
    }))
    .sort((a, b) => b.totalWeightKg - a.totalWeightKg);

  res.status(200).json({ success: true, data });
});

// GET /api/analytics/workers
const getWorkerAnalytics = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const colMatch = buildDateMatch('collectionDate', startDate, endDate);

  const [workers, collectionsByWorker] = await Promise.all([
    Worker.find({})
      .populate('userId', 'name email isActive')
      .lean(),
    Collection.aggregate([
      { $match: colMatch },
      {
        $group: {
          _id: '$workerId',
          totalCollectedKg: { $sum: '$collectedWeight' },
          collectionsLogged: { $sum: 1 },
        },
      },
    ]),
  ]);

  const colMap = Object.fromEntries(
    collectionsByWorker.map((c) => [String(c._id), c])
  );

  const data = workers
    .map((w) => {
      const col = colMap[String(w._id)] || { totalCollectedKg: 0, collectionsLogged: 0 };
      const completionRate =
        w.totalAssignments > 0
          ? Number(((w.completedAssignments / w.totalAssignments) * 100).toFixed(1))
          : 0;
      return {
        _id: w._id,
        workerId: w.workerId,
        name: w.userId?.name || w.workerId,
        assignedArea: w.assignedArea,
        vehicleType: w.vehicleType,
        availability: w.availability,
        totalAssignments: w.totalAssignments,
        completedAssignments: w.completedAssignments,
        completionRate,
        totalCollectedKg: Number(col.totalCollectedKg.toFixed(2)),
        collectionsLogged: col.collectionsLogged,
      };
    })
    .sort((a, b) => b.totalCollectedKg - a.totalCollectedKg);

  res.status(200).json({ success: true, data });
});

module.exports = {
  getOverview,
  getWasteCategories,
  getMonthlyAnalytics,
  getAreaAnalytics,
  getWorkerAnalytics,
};
