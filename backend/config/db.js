const mongoose = require('mongoose');
const env = require('./env');

let supportsTransactions = false;

/**
 * Connect to MongoDB and detect whether the connected topology supports
 * multi-document ACID transactions (replica set / sharded cluster).
 */
const connectDB = async (uriOverride) => {
  const uri = uriOverride || env.mongodbUri;
  const conn = await mongoose.connect(uri);

  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  return conn;
};

const isTransactionSupported = () => supportsTransactions;

const setTransactionSupport = (supported) => {
  supportsTransactions = Boolean(supported);
};

module.exports = {
  connectDB,
  isTransactionSupported,
  setTransactionSupport,
};
