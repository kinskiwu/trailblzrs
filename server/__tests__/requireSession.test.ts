import { Router } from 'express';
import request from 'supertest';
import { buildTestApp } from './support/buildTestApp.js';
import { signedInAuth, signedOutAuth } from './support/authStubs.js';

const parksRouter = () => {
  const router = Router();
  router.get('/', (_req, res) => {
    res.json({ user: res.locals.user });
  });
  return router;
};

describe('requireSession', () => {
  test('answers 401 with the JSON envelope when signed out', async () => {
    const app = buildTestApp(
      { parks: parksRouter() },
      { auth: signedOutAuth() },
    );

    const response = await request(app).get('/api/parks');

    expect(response.status).toBe(401);
    expect(response.type).toBe('application/json');
    expect(response.body).toEqual({
      success: false,
      message: 'Sign in required',
      details: null,
    });
  });

  test('lets a signed-in user through and exposes userId and name', async () => {
    const app = buildTestApp(
      { parks: parksRouter() },
      { auth: signedInAuth({ userId: 'u1', name: 'Ana Wu' }) },
    );

    const response = await request(app).get('/api/parks');

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ userId: 'u1', name: 'Ana Wu' });
  });

  test('GET /api/health answers 200 when signed out', async () => {
    const app = buildTestApp({}, { auth: signedOutAuth() });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
  });

  test('guards unknown /api paths too, so a stranger learns nothing', async () => {
    const app = buildTestApp({}, { auth: signedOutAuth() });

    const response = await request(app).get('/api/unknown');

    expect(response.status).toBe(401);
  });
});
