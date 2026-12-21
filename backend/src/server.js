'use strict';

const mongoose = require('mongoose');
const config = require('./config');
const logger = require('./logger');
const { createApp } = require('./app');
const { connectDB } = require('./db');

async function start() {
  const app = createApp();
  const server = app.listen(config.port, () => logger.info('API listening', { port: config.port, env: config.nodeEnv }));

  // Keep retrying the DB connection; /readyz reports 503 until connected.
  const connectWithRetry = async () => {
    try {
      await connectDB(config.mongoUri);
    } catch (err) {
      logger.error('MongoDB connection failed, retrying in 5s', { error: err.message });
      setTimeout(() => void connectWithRetry(), 5000);
    }
  };
  void connectWithRetry();

  const shutdown = (signal) => {
    logger.info('Shutting down', { signal });
    server.close(() => mongoose.connection.close().finally(() => process.exit(0)));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((err) => {
  logger.error('Fatal startup error', { error: err.message });
  process.exit(1);
});
