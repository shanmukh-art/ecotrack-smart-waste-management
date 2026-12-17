const express = require('express');
const {
  getOverview,
  getWasteCategories,
  getMonthlyAnalytics,
  getAreaAnalytics,
  getWorkerAnalytics,
} = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('ADMIN'));

router.get('/overview', getOverview);
router.get('/waste-categories', getWasteCategories);
router.get('/monthly', getMonthlyAnalytics);
router.get('/areas', getAreaAnalytics);
router.get('/workers', getWorkerAnalytics);

module.exports = router;
