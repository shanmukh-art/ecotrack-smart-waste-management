const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');
const { startScheduledBinSimulation } = require('./services/binSimulationService');

const startServer = async () => {
  try {
    await connectDB();
    console.log('MongoDB connected successfully.');

    if (env.enableBinSimulation) {
      startScheduledBinSimulation(env.binSimulationIntervalMs);
      console.log(`Smart bin simulation enabled (${env.binSimulationIntervalMs}ms interval).`);
    }

    app.listen(env.port, () => {
      console.log(`EcoTrack API server running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start EcoTrack server:', err.message);
    process.exit(1);
  }
};

startServer();
