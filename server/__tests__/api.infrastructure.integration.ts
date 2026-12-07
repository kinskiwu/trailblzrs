import request from 'supertest';
import { buildTestApp } from './support/buildTestApp.js';

describe('API Infrastructure', () => {
  const app = buildTestApp({});

  test('GET /api/test returns welcome message', async () => {
    const response = await request(app).get('/api/test');

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Welcome to Trailblzrs API!');
  });

  test('GET /api/nonexistent returns 404', async () => {
    const response = await request(app).get('/api/nonexistent');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toContain('not found');
    expect(response.body.details).toContain('GET /api/nonexistent');
  });

  test('POST /api/nonexistent returns 404 with correct method', async () => {
    const response = await request(app).post('/api/nonexistent');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.details).toContain('POST /api/nonexistent');
  });
});
