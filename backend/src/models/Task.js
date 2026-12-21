'use strict';

const mongoose = require('mongoose');

const STATUSES = ['pending', 'completed'];
const PRIORITIES = ['low', 'medium', 'high'];

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: STATUSES, default: 'pending' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
  },
  { timestamps: true, versionKey: false }
);

module.exports = { Task: mongoose.model('Task', taskSchema), STATUSES, PRIORITIES };
