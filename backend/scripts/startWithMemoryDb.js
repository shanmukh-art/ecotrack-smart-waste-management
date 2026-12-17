/**
 * Local development helper that boots a real MongoDB instance via
 * mongodb-memory-server, imports all 7 CSV datasets, seeds development demo
 * accounts, and starts the Express API on PORT 5000.
 * Use this when local mongod or MongoDB Atlas is unavailable.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const { importAllDatasets } = require('../seed/importData');
const { seedDemoAccounts } = require('../seed/seedDemo');
const app = require('../app');

(async () => {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  console.log(`Started MongoDB instance at ${uri}`);

  await connectDB(uri);
  await importAllDatasets({ logger: console });
  await seedDemoAccounts({ logger: console });

  const server = app.listen(env.port, () => {
    console.log(`EcoTrack API (Memory MongoDB) listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})();
