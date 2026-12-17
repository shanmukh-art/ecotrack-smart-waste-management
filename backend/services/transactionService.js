const mongoose = require('mongoose');
const { isTransactionSupported } = require('../config/db');

/**
 * Runs a multi-document database operation atomically using a MongoDB transaction
 * when supported (replica set / Atlas). On standalone MongoDB topologies without
 * oplog/replica-set support, executes with session=null and falls back gracefully.
 */
const runWithTransaction = async (workFn) => {
  if (!isTransactionSupported()) {
    return workFn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (err) {
    // Fallback if runtime topology rejects transactions (e.g. standalone mongod)
    if (
      err.code === 20 ||
      /Transaction numbers are only allowed on a replica set/i.test(err.message)
    ) {
      return workFn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};

module.exports = { runWithTransaction };
