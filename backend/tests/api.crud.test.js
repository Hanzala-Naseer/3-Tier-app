'use strict';

// Integration API tests against a real MongoDB (MONGO_URI). In Jenkins an ephemeral mongo container is used.
// Uses Node's built-in test runner: Jest's VM sandbox broke the MongoDB driver handshake metadata.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const { connectDB } = require('../src/db');

const MONGO_URI = process.env.MONGO_URI;
const app = createApp();

describe('Task CRUD API (MongoDB)', { skip: !MONGO_URI && 'MONGO_URI not set' }, () => {
  let id;

  before(async () => {
    await connectDB(MONGO_URI);
    await mongoose.connection.db.dropDatabase();
  });

  after(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.connection.close();
  });

  test('readiness is 200 when database is connected', async () => {
    const res = await request(app).get('/readyz');
    assert.equal(res.status, 200);
  });

  test('creates a task with defaults and timestamps', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'API test task', description: 'created by jest', priority: 'high' });
    assert.equal(res.status, 201);
    assert.equal(res.body.title, 'API test task');
    assert.equal(res.body.status, 'pending');
    assert.equal(res.body.priority, 'high');
    assert.ok(res.body.createdAt);
    assert.ok(res.body.updatedAt);
    id = res.body._id;
  });

  test('lists and reads tasks', async () => {
    const list = await request(app).get('/api/tasks');
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    const one = await request(app).get(`/api/tasks/${id}`);
    assert.equal(one.body.title, 'API test task');
  });

  test('updates a task and marks it completed', async () => {
    const res = await request(app).put(`/api/tasks/${id}`).send({ title: 'API test task (edited)', status: 'completed' });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'completed');
    assert.equal(res.body.title, 'API test task (edited)');
  });

  test('filters by status and reports stats', async () => {
    await request(app).post('/api/tasks').send({ title: 'Second task' });
    const completed = await request(app).get('/api/tasks?status=completed');
    assert.equal(completed.body.length, 1);
    const pending = await request(app).get('/api/tasks?status=pending');
    assert.equal(pending.body.length, 1);
    const stats = await request(app).get('/api/tasks/stats');
    assert.deepEqual(stats.body, { total: 2, completed: 1, pending: 1 });
  });

  test('deletes a task and returns 404 afterwards', async () => {
    const del = await request(app).delete(`/api/tasks/${id}`);
    assert.equal(del.status, 204);
    const again = await request(app).get(`/api/tasks/${id}`);
    assert.equal(again.status, 404);
  });
});
