'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const taskRoutes = require('./routes/tasks');
const requestLogger = require('./middleware/requestLogger');
const { register, metricsMiddleware } = require('./middleware/metrics');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { isDBConnected } = require('./db');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  // CORS is only needed for local development; in Kubernetes the frontend and API share one origin via Ingress.
  if (config.corsOrigin) app.use(cors({ origin: config.corsOrigin.split(',') }));
  app.use(express.json({ limit: '10kb' }));
  app.use(metricsMiddleware);
  app.use(requestLogger);

  // Liveness: process is running.
  app.get('/healthz', (_req, res) => res.json({ status: 'ok', version: config.appVersion }));

  // Readiness: only ready to receive traffic when MongoDB is connected.
  app.get('/readyz', (_req, res) => {
    const db = isDBConnected();
    res.status(db ? 200 : 503).json({ status: db ? 'ready' : 'not ready', database: db ? 'connected' : 'disconnected' });
  });

  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.use('/api/tasks', taskRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
