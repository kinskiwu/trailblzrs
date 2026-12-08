import { Router } from 'express';
import request from 'supertest';
import { buildTestApp } from './support/buildTestApp.js';
import { signedInAsHeaderUser } from './support/authStubs.js';

const ok = (_req: unknown, res: { json: (body: object) => void }) => {
  res.json({ ok: true });
};

const buildApp = () => {
  const plan = Router();
  plan.get('/geocode', ok);
  plan.get('/geocode/place', ok);
  plan.post('/plan', ok);
  const trips = Router();
  trips.get('/', ok);
  trips.post('/', ok);
  trips.put('/:tripId', ok);
  const tripRoute = Router();
  tripRoute.get('/:tripId/route', ok);
  return buildTestApp(
    { plan, trips, tripRoute },
    { auth: signedInAsHeaderUser() },
  );
};

const callTimes = async (
  times: number,
  send: () => request.Test,
): Promise<request.Response> => {
  let last = await send();
  for (let i = 1; i < times; i += 1) last = await send();
  return last;
};

describe('rate limits', () => {
  test('the 61st geocode call in a minute is 429 for that user only', async () => {
    const app = buildApp();
    const ana = () =>
      request(app).get('/api/geocode').set('x-test-user', 'ana');

    const sixtieth = await callTimes(60, ana);
    const sixtyFirst = await ana();
    const other = await request(app)
      .get('/api/geocode')
      .set('x-test-user', 'ben');

    expect(sixtieth.status).toBe(200);
    expect(sixtyFirst.status).toBe(429);
    expect(sixtyFirst.headers.ratelimit).toBeDefined();
    expect(sixtyFirst.body).toEqual({
      success: false,
      message: 'Too many requests',
      details: null,
    });
    expect(other.status).toBe(200);
  });

  test('geocode subpaths share the geocode limit', async () => {
    const app = buildApp();
    await callTimes(60, () =>
      request(app).get('/api/geocode').set('x-test-user', 'ana'),
    );

    const response = await request(app)
      .get('/api/geocode/place')
      .set('x-test-user', 'ana');

    expect(response.status).toBe(429);
  });

  test('the 21st plan call in a minute is 429', async () => {
    const app = buildApp();
    const send = () => request(app).post('/api/plan').set('x-test-user', 'ana');

    expect((await callTimes(20, send)).status).toBe(200);
    expect((await send()).status).toBe(429);
  });

  test('the 21st trip route call in a minute is 429, apart from the plan limit', async () => {
    const app = buildApp();
    const send = () =>
      request(app).get('/api/trips/t1/route').set('x-test-user', 'ana');

    expect((await callTimes(20, send)).status).toBe(200);
    expect((await send()).status).toBe(429);
    const plan = await request(app).post('/api/plan').set('x-test-user', 'ana');
    expect(plan.status).toBe(200);
  });

  test('POST and PUT /api/trips share a limit of 30 writes a minute', async () => {
    const app = buildApp();
    const post = () =>
      request(app).post('/api/trips').set('x-test-user', 'ana');
    const put = () =>
      request(app).put('/api/trips/t1').set('x-test-user', 'ana');

    await callTimes(15, post);
    expect((await callTimes(15, put)).status).toBe(200);
    expect((await post()).status).toBe(429);
    expect((await put()).status).toBe(429);
  });

  test('reading trips is not limited', async () => {
    const app = buildApp();
    const send = () => request(app).get('/api/trips').set('x-test-user', 'ana');

    expect((await callTimes(40, send)).status).toBe(200);
  });
});
