const WasteBin = require('../models/WasteBin');
const { computeBinStatus } = require('../models/WasteBin');
const { notifyAdmins } = require('./notificationService');

/**
 * Simulates smart-bin sensor fill-level progression across active bins.
 * When a bin transitions into 'Overflowing' (>= 95%), persists an Alert notification
 * for administrators in MongoDB.
 */
const simulateBinTick = async ({ binIds = null, maxDelta = 12 } = {}) => {
  const query = binIds && binIds.length > 0 ? { _id: { $in: binIds } } : {};
  const bins = await WasteBin.find(query);

  const updatedBins = [];
  const overflowingAlerts = [];

  for (const bin of bins) {
    const prevStatus = bin.status;
    // Randomly increment most bins slightly; occasionally keep steady
    const delta = Math.floor(Math.random() * (maxDelta + 1));
    const nextFill = Math.min(100, bin.currentFillPercentage + delta);
    const nextStatus = computeBinStatus(nextFill);

    if (nextFill !== bin.currentFillPercentage || nextStatus !== bin.status) {
      bin.currentFillPercentage = nextFill;
      bin.status = nextStatus;
      bin.lastUpdated = new Date();
      await bin.save();
      updatedBins.push(bin);

      if (nextStatus === 'Overflowing' && prevStatus !== 'Overflowing') {
        await notifyAdmins({
          title: `Smart Bin Overflowing: ${bin.binCode}`,
          message: `Simulated sensor alert: ${bin.binCode} (${bin.area}) reached ${nextFill}% fill capacity.`,
          type: 'Alert',
        });
        overflowingAlerts.push(bin.binCode);
      }
    }
  }

  return {
    totalChecked: bins.length,
    updatedCount: updatedBins.length,
    overflowingAlerts,
  };
};

let simulationTimer = null;

const startScheduledBinSimulation = (intervalMs = 60000) => {
  if (simulationTimer) return simulationTimer;
  simulationTimer = setInterval(() => {
    simulateBinTick({ maxDelta: 6 }).catch((err) => {
      // Log quietly without crashing server
      console.error('Bin simulation tick error:', err.message);
    });
  }, intervalMs);
  if (typeof simulationTimer.unref === 'function') {
    simulationTimer.unref();
  }
  return simulationTimer;
};

const stopScheduledBinSimulation = () => {
  if (simulationTimer) {
    clearInterval(simulationTimer);
    simulationTimer = null;
  }
};

module.exports = {
  simulateBinTick,
  startScheduledBinSimulation,
  stopScheduledBinSimulation,
};
