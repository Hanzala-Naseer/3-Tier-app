'use strict';

const logger = require('../logger');
const { isDBConnected } = require('../db');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function notFound(req, _res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));
}

// Centralized error handler: consistent JSON error format, no stack traces leaked to clients.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON body';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => e.message);
  }

  // While MongoDB is unreachable, report a retryable 503 instead of a generic 500.
  if (status >= 500 && !isDBConnected()) {
    logger.warn('Request failed while database unavailable', { path: req.path, method: req.method, error: err.message });
    return res.status(503).json({ error: 'Database temporarily unavailable, please retry' });
  }

  if (status >= 500) {
    logger.error('Unhandled error', { path: req.path, method: req.method, error: err.message });
    message = 'Internal server error';
    details = undefined;
  }

  res.status(status).json({ error: message, ...(details ? { details } : {}) });
}

module.exports = { HttpError, notFound, errorHandler };
