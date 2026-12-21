'use strict';

const mongoose = require('mongoose');
const logger = require('./logger');

mongoose.set('strictQuery', true);

let listenersAttached = false;

async function connectDB(uri) {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
    mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
    mongoose.connection.on('error', (err) => logger.error('MongoDB error', { error: err.message }));
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = { connectDB, isDBConnected };
