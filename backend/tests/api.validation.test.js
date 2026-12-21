'use strict';

// API tests that do not need a database: health, metrics, validation and error handling.
const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();

describe('Health and metrics endpoints', () => {
  test('GET /healthz returns ok', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /readyz returns 503 when database is not connected', async () => {
    const res = await request(app).get('/readyz');
    expect(res.status).toBe(503);
    expect(res.body.database).toBe('disconnected');
  });

  test('GET /metrics exposes Prometheus metrics', async () => {
    await request(app).get('/healthz');
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_requests_total');
    expect(res.text).toContain('http_request_duration_seconds');
  });
});

describe('Input validation', () => {
  test('POST without title is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ description: 'no title' });
    expect(res.status).toBe(400);
    expect(res.body.details).toContain('Title is required');
  });

  test('POST with too-short title is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'ab' });
    expect(res.status).toBe(400);
    expect(res.body.details).toContain('Title must be between 3 and 100 characters');
  });

  test('POST with invalid priority and status is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Valid', priority: 'urgent', status: 'done' });
    expect(res.status).toBe(400);
    expect(res.body.details).toEqual(expect.arrayContaining([
      'Priority must be one of: low, medium, high',
      'Status must be one of: pending, completed',
    ]));
  });

  test('POST with unknown fields is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Valid title', isAdmin: true });
    expect(res.status).toBe(400);
    expect(res.body.details[0]).toMatch(/Unknown field/);
  });

  test('Malformed JSON returns 400', async () => {
    const res = await request(app).post('/api/tasks').set('Content-Type', 'application/json').send('{"title":');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Malformed JSON body');
  });

  test('Invalid task id returns 400', async () => {
    const res = await request(app).get('/api/tasks/not-an-id');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid task id');
  });

  test('Invalid status filter returns 400', async () => {
    const res = await request(app).get('/api/tasks?status=archived');
    expect(res.status).toBe(400);
  });

  test('Empty update is rejected', async () => {
    const res = await request(app).put('/api/tasks/64b7f0c2a1b2c3d4e5f60718').send({});
    expect(res.status).toBe(400);
  });

  test('Unknown route returns 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/Route not found/);
  });
});
