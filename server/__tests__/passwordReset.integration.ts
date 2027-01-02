import type { Server } from 'node:http';
import { Router } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createAuth } from '../src/auth.js';
import { addUser, resetPassword } from '../src/commands/userCommands.js';
import { buildTestApp } from './support/buildTestApp.js';
import { listenOnLoopback } from './support/loopback.js';

const BASE_URL = 'http://localhost:3000';
const EMAIL = 'ana@example.com';

describe('password reset against MongoDB', () => {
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
      res.json({});
    });
    server = await listenOnLoopback(buildTestApp({ parks }, { auth }));
    await addUser(await auth.$context, {
      email: EMAIL,
      name: 'Ana Wu',
      password: 'correct horse',
    });
  }, 120_000);

  afterAll(async () => {
    server?.close();
    await connection?.close();
    await mongod?.stop();
  });

  const signIn = (password: string) =>
    request(server)
      .post('/api/auth/sign-in/email')
      .send({ email: EMAIL, password });

  test('signs out the open session and accepts the new password', async () => {
    const signedIn = await signIn('correct horse');
    const cookie = (signedIn.headers['set-cookie'] as unknown as string[]).map(
      (value) => value.split(';')[0],
    );
    const openData = () =>
      request(server).get('/api/parks').set('Cookie', cookie);
    expect((await openData()).status).toBe(200);

    await resetPassword(await auth.$context, {
      email: EMAIL,
      password: 'new password',
    });

    expect((await openData()).status).toBe(401);
    expect((await signIn('new password')).status).toBe(200);
  });
});
