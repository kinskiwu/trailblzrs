import type { Server } from 'node:http';
import { Router } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createAuth } from '../src/auth.js';
import {
  addUser,
  resetPassword,
  seedDevUser,
} from '../src/commands/userCommands.js';
import { buildTestApp } from './support/buildTestApp.js';
import { listenOnLoopback } from './support/loopback.js';

const BASE_URL = 'http://localhost:3000';
const SIGN_IN = '/api/auth/sign-in/email';

describe('real Better Auth against MongoDB', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let auth: ReturnType<typeof createAuth>;
  let server: Server;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    auth = createAuth({
      db: connection.getClient().db(),
      secret: 'test-secret-test-secret-test-secret',
      baseUrl: BASE_URL,
      trustedOrigins: [],
    });
    const parks = Router();
    parks.get('/', (_req, res) => {
      res.json({ user: res.locals.user });
    });
    server = await listenOnLoopback(buildTestApp({ parks }, { auth }));
    await addUser(await auth.$context, {
      email: 'Ana@Example.com',
      name: 'Ana Wu',
      password: 'correct horse',
    });
  }, 120_000);

  afterAll(async () => {
    server?.close();
    await connection?.close();
    await mongod?.stop();
  });

  const signIn = (email: string, password: string) =>
    request(server).post(SIGN_IN).send({ email, password });

  test('a user created by addUser signs in and gets an httpOnly cookie', async () => {
    const response = await signIn('ana@example.com', 'correct horse');

    expect(response.status).toBe(200);
    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies.join(';')).toMatch(/session_token=/);
    expect(cookies.every((cookie) => /httponly/i.test(cookie))).toBe(true);
  });

  test('the cookie opens a protected route as that user', async () => {
    const signedIn = await signIn('ana@example.com', 'correct horse');
    const cookie = (signedIn.headers['set-cookie'] as unknown as string[]).map(
      (value) => value.split(';')[0],
    );

    const response = await request(server)
      .get('/api/parks')
      .set('Cookie', cookie);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ name: 'Ana Wu' });
  });

  test('a protected route is 401 without the cookie', async () => {
    const response = await request(server).get('/api/parks');

    expect(response.status).toBe(401);
  });

  test('a wrong password does not sign in', async () => {
    const response = await signIn('ana@example.com', 'wrong password');

    expect(response.status).toBe(401);
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  test('sign-up over HTTP is refused and creates no user', async () => {
    const response = await request(server)
      .post('/api/auth/sign-up/email')
      .send({ email: 'eve@example.com', name: 'Eve', password: 'password123' });

    expect(response.status).toBe(400);
    expect(
      (await signIn('eve@example.com', 'password123')).headers['set-cookie'],
    ).toBeUndefined();
  });

  test('resetPassword replaces the old password', async () => {
    await resetPassword(await auth.$context, {
      email: 'ana@example.com',
      password: 'new password',
    });

    expect((await signIn('ana@example.com', 'correct horse')).status).toBe(401);
    expect((await signIn('ana@example.com', 'new password')).status).toBe(200);
  });

  test('seedDevUser creates a dev user who signs in', async () => {
    await seedDevUser(await auth.$context, {
      isProduction: false,
      password: 'dev password',
    });

    const response = await signIn('dev@trailblzrs.test', 'dev password');

    expect(response.status).toBe(200);
  });
});
