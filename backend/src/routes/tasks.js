'use strict';

const express = require('express');
const { Task } = require('../models/Task');
const { HttpError } = require('../middleware/errorHandler');
const { validateTaskPayload, validateId, validateStatusFilter } = require('../middleware/validate');
const { taskOperationsTotal } = require('../middleware/metrics');
const logger = require('../logger');

const router = express.Router();

// GET /api/tasks?status=all|pending|completed
router.get('/', async (req, res) => {
  const status = validateStatusFilter(req.query.status);
  const filter = status ? { status } : {};
  const tasks = await Task.find(filter).sort({ createdAt: -1 }).lean();
  taskOperationsTotal.inc({ operation: 'list' });
  res.json(tasks);
});

// GET /api/tasks/stats -> { total, completed, pending }
router.get('/stats', async (_req, res) => {
  const [total, completed] = await Promise.all([
    Task.countDocuments(),
    Task.countDocuments({ status: 'completed' }),
  ]);
  res.json({ total, completed, pending: total - completed });
});

router.get('/:id', validateId, async (req, res) => {
  const task = await Task.findById(req.params.id).lean();
  if (!task) throw new HttpError(404, 'Task not found');
  taskOperationsTotal.inc({ operation: 'read' });
  res.json(task);
});

router.post('/', async (req, res) => {
  const data = validateTaskPayload(req.body, false);
  const task = await Task.create(data);
  taskOperationsTotal.inc({ operation: 'create' });
  logger.info('task created', { id: String(task._id) });
  res.status(201).json(task);
});

router.put('/:id', validateId, async (req, res) => {
  const data = validateTaskPayload(req.body, true);
  const task = await Task.findByIdAndUpdate(req.params.id, { $set: data }, { returnDocument: 'after', runValidators: true }).lean();
  if (!task) throw new HttpError(404, 'Task not found');
  taskOperationsTotal.inc({ operation: 'update' });
  res.json(task);
});

router.delete('/:id', validateId, async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id).lean();
  if (!task) throw new HttpError(404, 'Task not found');
  taskOperationsTotal.inc({ operation: 'delete' });
  logger.info('task deleted', { id: req.params.id });
  res.status(204).end();
});

module.exports = router;
