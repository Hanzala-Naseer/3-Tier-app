'use strict';

// All configuration comes from environment variables (no hardcoded credentials).
const config = {
  port: Number.parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/taskdb',
  corsOrigin: process.env.CORS_ORIGIN || '',
  nodeEnv: process.env.NODE_ENV || 'development',
  appVersion: process.env.APP_VERSION || 'dev',
};

module.exports = config;
