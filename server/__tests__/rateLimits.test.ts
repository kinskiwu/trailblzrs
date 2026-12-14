import { Agent, type Server } from 'node:http';
import { Router } from 'express';
import request from 'supertest';
import { createRateLimits } from '../src/middleware/rateLimits.js';
import { createTripsRouter } from '../src/routes/tripsRouter.js';
import { buildTestApp } from './support/buildTestApp.js';
import { signedInAsHeaderUser } from './support/authStubs.js';
import { listenOnLoopback } from './support/loopback.js';

const ok = (_req: unknown, res: { json: (body: object) => void }) => {
  res.json({ ok: true });
};

const servers: Server[] = [];
const connection = new Agent({ keepAlive: true, maxSockets: 1 });

const buildApp = async () => {
  const plan = Router();
  plan.get('/geocode', ok);
  plan.get('/geocode/place', ok);
  plan.post('/plan', ok);
  const trips = createTripsRouter(
    {
      listTrips: ok,
      createTrip: ok,
      updateTrip: ok,
      renameTrip: ok,
      deleteTrip: ok,
      restoreTrip: ok,
      getTripById: ok,
    } as never,
    { getTripRoute: ok } as never,
    createRateLimits(),
  );
  const favorites = Router();
  favorites.get('/', ok);
  favorites.put('/:parkId', ok);
  favorites.delete('/:parkId', ok);
  const server = await listenOnLoopback(
    buildTestApp({ plan, trips, favorites }, { auth: signedInAsHeaderUser() }),
  );
  servers.push(server);
  return server;
};

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Reuses one connection, so the many calls below open one socket, not dozens. */
const caller =
  (server: Server, user: string) => (method: Method, path: string) =>
    request(server)[method](path).set('x-test-user', user).agent(connection);

const repeat = async (
  times: number,
  send: () => Promise<request.Response> | request.Test,
): Promise<request.Response> => {
  let last = await send();
  for (let i = 1; i < times; i += 1) last = await send();
  return last;
};

describe('rate limits', () => {
  afterEach(() => {
    servers.splice(0).forEach((server) => server.close());
  });
  afterAll(() => connection.destroy());

  test('the 61st geocode call in a minute is 429 for that user only', async () => {
    const server = await buildApp();
    const ana = caller(server, 'ana');

    const sixtieth = await repeat(60, () => ana('get', '/api/geocode'));
    const sixtyFirst = await ana('get', '/api/geocode');
    const other = await caller(server, 'ben')('get', '/api/geocode');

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
    const ana = caller(await buildApp(), 'ana');
    await repeat(60, () => ana('get', '/api/geocode'));

    const response = await ana('get', '/api/geocode/place');

    expect(response.status).toBe(429);
  });

  test('the 21st plan call in a minute is 429', async () => {
    const ana = caller(await buildApp(), 'ana');

    expect((await repeat(20, () => ana('post', '/api/plan'))).status).toBe(200);
    expect((await ana('post', '/api/plan')).status).toBe(429);
  });

  test('the 21st trip route call in a minute is 429, apart from the plan limit', async () => {
    const ana = caller(await buildApp(), 'ana');

    expect(
      (await repeat(20, () => ana('get', '/api/trips/t1/route'))).status,
    ).toBe(200);
    expect((await ana('get', '/api/trips/t1/route')).status).toBe(429);
    expect((await ana('post', '/api/plan')).status).toBe(200);
  });

  test('POST, PUT, PATCH, DELETE and restore on /api/trips share a limit of 30 writes a minute', async () => {
    const ana = caller(await buildApp(), 'ana');

    await repeat(10, () => ana('post', '/api/trips'));
    await repeat(5, () => ana('put', '/api/trips/t1'));
    await repeat(5, () => ana('patch', '/api/trips/t1'));
    expect(
      (await repeat(10, () => ana('delete', '/api/trips/t1'))).status,
    ).toBe(200);
    expect((await ana('post', '/api/trips')).status).toBe(429);
    expect((await ana('put', '/api/trips/t1')).status).toBe(429);
    expect((await ana('patch', '/api/trips/t1')).status).toBe(429);
    expect((await ana('delete', '/api/trips/t1')).status).toBe(429);
    expect((await ana('post', '/api/trips/t1/restore')).status).toBe(429);
  });

  test('PUT and DELETE favourites share a limit of 30 writes a minute', async () => {
    const ana = caller(await buildApp(), 'ana');

    await repeat(15, () => ana('put', '/api/me/favorites/p1'));
    expect(
      (await repeat(15, () => ana('delete', '/api/me/favorites/p1'))).status,
    ).toBe(200);
    expect((await ana('put', '/api/me/favorites/p1')).status).toBe(429);
    expect((await ana('delete', '/api/me/favorites/p1')).status).toBe(429);
    expect((await ana('get', '/api/me/favorites')).status).toBe(200);
  });

  test('reading trips is not limited', async () => {
    const ana = caller(await buildApp(), 'ana');

    expect((await repeat(40, () => ana('get', '/api/trips'))).status).toBe(200);
  });
});
