'use strict';

const logger = require('../logger');

function requestLogger(req, res, next) {
  if (req.path === '/metrics' || req.path === '/healthz' || req.path === '/readyz') return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    logger.info('request', { method: req.method, path: req.originalUrl, status: res.statusCode, durationMs: Math.round(ms) });
  });
  return next();
}

module.exports = requestLogger;
