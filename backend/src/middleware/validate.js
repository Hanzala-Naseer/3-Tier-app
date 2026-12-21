'use strict';

const mongoose = require('mongoose');
const { STATUSES, PRIORITIES } = require('../models/Task');
const { HttpError } = require('./errorHandler');

const ALLOWED_FIELDS = ['title', 'description', 'status', 'priority'];

/**
 * Validates a task payload. When `partial` is true (updates) only the supplied fields are checked.
 * Returns a sanitized object containing only allowed fields.
 */
function validateTaskPayload(body, partial = false) {
  const errors = [];
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }

  const unknown = Object.keys(body).filter((k) => !ALLOWED_FIELDS.includes(k));
  if (unknown.length > 0) errors.push(`Unknown field(s): ${unknown.join(', ')}`);

  const data = {};
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || body.title.trim().length === 0) {
      errors.push('Title is required');
    } else if (body.title.trim().length < 3 || body.title.trim().length > 100) {
      errors.push('Title must be between 3 and 100 characters');
    } else {
      data.title = body.title.trim();
    }
  }
  if (body.description !== undefined) {
    if (typeof body.description !== 'string') errors.push('Description must be text');
    else if (body.description.trim().length > 500) errors.push('Description must be at most 500 characters');
    else data.description = body.description.trim();
  }
  if (body.status !== undefined) {
    if (STATUSES.includes(body.status)) data.status = body.status;
    else errors.push(`Status must be one of: ${STATUSES.join(', ')}`);
  }
  if (body.priority !== undefined) {
    if (PRIORITIES.includes(body.priority)) data.priority = body.priority;
    else errors.push(`Priority must be one of: ${PRIORITIES.join(', ')}`);
  }
  if (partial && Object.keys(body).length === 0) errors.push('At least one field is required for an update');

  if (errors.length > 0) throw new HttpError(400, 'Validation failed', errors);
  return data;
}

function validateId(req, _res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new HttpError(400, 'Invalid task id'));
  }
  return next();
}

function validateStatusFilter(status) {
  if (status === undefined || status === '' || status === 'all') return undefined;
  if (!STATUSES.includes(status)) {
    throw new HttpError(400, `Status filter must be one of: all, ${STATUSES.join(', ')}`);
  }
  return status;
}

module.exports = { validateTaskPayload, validateId, validateStatusFilter };
