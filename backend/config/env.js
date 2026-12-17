const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const parseAllowedOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ecotrack',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'ecotrack_test_jwt_secret_key' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: parseAllowedOrigins(process.env.CLIENT_URL),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  enableBinSimulation: process.env.ENABLE_BIN_SIMULATION === 'true',
  binSimulationIntervalMs: Number(process.env.BIN_SIMULATION_INTERVAL_MS) || 60000,
  demoAccountPassword: process.env.DEMO_ACCOUNT_PASSWORD || 'EcoTrack@Demo2026',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
};

if (!env.jwtSecret && env.nodeEnv !== 'test') {
  throw new Error('JWT_SECRET environment variable must be configured.');
}

module.exports = env;
