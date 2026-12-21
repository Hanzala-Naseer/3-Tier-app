'use strict';

// API tests that do not need a database: health, metrics, validation and error handling.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp();

describe('Health and metrics endpoints', () => {
  test('GET /healthz returns ok', async () => {
    const res = await request(app).get('/healthz');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  test('GET /readyz returns 503 when database is not connected', async () => {
    const res = await request(app).get('/readyz');
    assert.equal(res.status, 503);
    assert.equal(res.body.database, 'disconnected');
  });

  test('GET /api/tasks returns 503 (not 500) when database is unavailable', async () => {
    const res = await request(app).get('/api/tasks');
    assert.equal(res.status, 503);
    assert.match(res.body.error, /Database temporarily unavailable/);
  });

  test('GET /metrics exposes Prometheus metrics', async () => {
    await request(app).get('/healthz');
    const res = await request(app).get('/metrics');
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('http_requests_total'));
    assert.ok(res.text.includes('http_request_duration_seconds'));
  });
});

describe('Input validation', () => {
  test('POST without title is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ description: 'no title' });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.includes('Title is required'));
  });

  test('POST with too-short title is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'ab' });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.includes('Title must be between 3 and 100 characters'));
  });

  test('POST with invalid priority and status is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Valid', priority: 'urgent', status: 'done' });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.includes('Priority must be one of: low, medium, high'));
    assert.ok(res.body.details.includes('Status must be one of: pending, completed'));
  });

  test('POST with unknown fields is rejected', async () => {
    const res = await request(app).post('/api/tasks').send({ title: 'Valid title', isAdmin: true });
    assert.equal(res.status, 400);
    assert.match(res.body.details[0], /Unknown field/);
  });

  test('Malformed JSON returns 400', async () => {
    const res = await request(app).post('/api/tasks').set('Content-Type', 'application/json').send('{"title":');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Malformed JSON body');
  });

  test('Invalid task id returns 400', async () => {
    const res = await request(app).get('/api/tasks/not-an-id');
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Invalid task id');
  });

  test('Invalid status filter returns 400', async () => {
    const res = await request(app).get('/api/tasks?status=archived');
    assert.equal(res.status, 400);
  });

  test('Empty update is rejected', async () => {
    const res = await request(app).put('/api/tasks/64b7f0c2a1b2c3d4e5f60718').send({});
    assert.equal(res.status, 400);
  });

  test('Unknown route returns 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');
    assert.equal(res.status, 404);
    assert.match(res.body.error, /Route not found/);
  });
});
