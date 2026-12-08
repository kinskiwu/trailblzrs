import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { Express } from 'express';
import { FavoritesController } from '../src/controllers/favoritesController.js';
import { favoriteSchema } from '../src/models/favoriteSchema.js';
import { createFavoritesRouter } from '../src/routes/favoritesRouter.js';
import { FavoritesService } from '../src/services/favoritesService.js';
import { signedInAsHeaderUser, signedOutAuth } from './support/authStubs.js';
import { buildTestApp } from './support/buildTestApp.js';
import { fakeParksService } from './support/stubs.js';

const MAX_PARK_ID_LENGTH = 64;
const CATALOG_PARK_IDS = ['p1', 'p'.repeat(MAX_PARK_ID_LENGTH)];

describe('Favourites API', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let app: Express;

  const favoritesRouter = () => {
    const parks = fakeParksService();
    parks.getParksByIds.mockImplementation((async (parkIds: string[]) =>
      parkIds
        .filter((parkId) => CATALOG_PARK_IDS.includes(parkId))
        .map((parkId) => ({ parkId }))) as never);
    return createFavoritesRouter(
      new FavoritesController(
        new FavoritesService(connection.model('Favorite', favoriteSchema)),
        parks,
      ),
    );
  };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    await connection.model('Favorite', favoriteSchema).init();
    app = buildTestApp(
      { favorites: favoritesRouter() },
      { auth: signedInAsHeaderUser() },
    );
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  test('a user adds a park twice, lists it once and removes it twice', async () => {
    const as = (user: string, method: 'get' | 'put' | 'delete', path = '') =>
      request(app)[method](`/api/me/favorites${path}`).set('x-test-user', user);

    expect((await as('u1', 'put', '/p1')).status).toBe(204);
    expect((await as('u1', 'put', '/p1')).status).toBe(204);

    const own = await as('u1', 'get');
    expect(own.status).toBe(200);
    expect(own.body).toEqual({ success: true, data: ['p1'] });
    expect((await as('u2', 'get')).body.data).toEqual([]);

    expect((await as('u2', 'delete', '/p1')).status).toBe(204);
    expect((await as('u1', 'get')).body.data).toEqual(['p1']);

    expect((await as('u1', 'delete', '/p1')).status).toBe(204);
    expect((await as('u1', 'delete', '/p1')).status).toBe(204);
    expect((await as('u1', 'get')).body.data).toEqual([]);
  });

  test('a park id missing from the catalog is a 404 and stores nothing', async () => {
    const put = await request(app)
      .put('/api/me/favorites/not-a-park')
      .set('x-test-user', 'u4');
    const list = await request(app)
      .get('/api/me/favorites')
      .set('x-test-user', 'u4');

    expect(put.status).toBe(404);
    expect(list.body.data).toEqual([]);
  });

  test('a park id of exactly 64 characters is accepted', async () => {
    const response = await request(app)
      .put(`/api/me/favorites/${'p'.repeat(MAX_PARK_ID_LENGTH)}`)
      .set('x-test-user', 'u3');

    expect(response.status).toBe(204);
  });

  test.each(['put', 'delete'] as const)(
    '%s rejects a park id over 64 characters',
    async (method) => {
      const response = await request(app)
        [method](`/api/me/favorites/${'p'.repeat(MAX_PARK_ID_LENGTH + 1)}`)
        .set('x-test-user', 'u1');

      expect(response.status).toBe(400);
    },
  );

  test('a request without a session is rejected', async () => {
    const signedOut = buildTestApp(
      { favorites: favoritesRouter() },
      { auth: signedOutAuth() },
    );

    const response = await request(signedOut).get('/api/me/favorites');

    expect(response.status).toBe(401);
  });
});
