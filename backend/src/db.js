'use strict';

const mongoose = require('mongoose');
const logger = require('./logger');

mongoose.set('strictQuery', true);
// Fail fast instead of queueing queries for 10s while MongoDB is unreachable; the error handler maps this to 503.
mongoose.set('bufferCommands', false);

let listenersAttached = false;

async function connectDB(uri) {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
    mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
    mongoose.connection.on('error', (err) => logger.error('MongoDB error', { error: err.message }));
  }
  // heartbeatFrequencyMS 2s: detect a restarted MongoDB pod quickly (default 10s made recovery take ~50s).
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, heartbeatFrequencyMS: 2000 });
}

function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = { connectDB, isDBConnected };
