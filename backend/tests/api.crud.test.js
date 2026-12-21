'use strict';

// Integration API tests against a real MongoDB (MONGO_URI). In Jenkins an ephemeral mongo container is used.
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const { connectDB } = require('../src/db');

const MONGO_URI = process.env.MONGO_URI;
const describeIfDb = MONGO_URI ? describe : describe.skip;
const app = createApp();

describeIfDb('Task CRUD API (MongoDB)', () => {
  let id;

  beforeAll(async () => {
    await connectDB(MONGO_URI);
    await mongoose.connection.db.dropDatabase();
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.connection.close();
  });

  test('readiness is 200 when database is connected', async () => {
    const res = await request(app).get('/readyz');
    expect(res.status).toBe(200);
  });

  test('creates a task with defaults and timestamps', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'API test task', description: 'created by jest', priority: 'high' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'API test task', status: 'pending', priority: 'high' });
    expect(res.body.createdAt).toBeDefined();
    expect(res.body.updatedAt).toBeDefined();
    id = res.body._id;
  });

  test('lists and reads tasks', async () => {
    const list = await request(app).get('/api/tasks');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    const one = await request(app).get(`/api/tasks/${id}`);
    expect(one.body.title).toBe('API test task');
  });

  test('updates a task and marks it completed', async () => {
    const res = await request(app).put(`/api/tasks/${id}`).send({ title: 'API test task (edited)', status: 'completed' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.title).toBe('API test task (edited)');
  });

  test('filters by status and reports stats', async () => {
    await request(app).post('/api/tasks').send({ title: 'Second task' });
    const completed = await request(app).get('/api/tasks?status=completed');
    expect(completed.body).toHaveLength(1);
    const pending = await request(app).get('/api/tasks?status=pending');
    expect(pending.body).toHaveLength(1);
    const stats = await request(app).get('/api/tasks/stats');
    expect(stats.body).toEqual({ total: 2, completed: 1, pending: 1 });
  });

  test('deletes a task and returns 404 afterwards', async () => {
    const del = await request(app).delete(`/api/tasks/${id}`);
    expect(del.status).toBe(204);
    const again = await request(app).get(`/api/tasks/${id}`);
    expect(again.status).toBe(404);
  });
});
