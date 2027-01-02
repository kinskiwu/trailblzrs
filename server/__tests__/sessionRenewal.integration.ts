import type { Server } from 'node:http';
import { Router } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createAuth } from '../src/auth.js';
import { addUser } from '../src/commands/userCommands.js';
import { buildTestApp } from './support/buildTestApp.js';
import { listenOnLoopback } from './support/loopback.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('session renewal with real Better Auth', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let server: Server;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    const auth = createAuth({
      db: connection.getClient().db(),
      secret: 'test-secret-test-secret-test-secret',
      baseUrl: 'http://localhost:3000',
      trustedOrigins: [],
    });
    const parks = Router();
    parks.get('/', (_req, res) => {
      res.json({});
    });
    server = await listenOnLoopback(buildTestApp({ parks }, { auth }));
    await addUser(await auth.$context, {
      email: 'ana@example.com',
      name: 'Ana Wu',
      password: 'correct horse',
    });
  }, 120_000);

  afterAll(async () => {
    server?.close();
    await connection?.close();
    await mongod?.stop();
  });

  test('a data request leaves a due session for get-session to renew', async () => {
    const signedIn = await request(server)
      .post('/api/auth/sign-in/email')
      .send({ email: 'ana@example.com', password: 'correct horse' });
    const cookie = (signedIn.headers['set-cookie'] as unknown as string[]).map(
      (value) => value.split(';')[0],
    );
    const sessions = connection.getClient().db().collection('session');
    const storedExpiry = async () =>
      (await sessions.findOne())?.expiresAt.getTime();
    // Two days into the 30-day lifetime, past the one-day renewal age.
    const dueExpiry = Date.now() + 28 * DAY_MS;
    await sessions.updateOne(
      {},
      {
        $set: {
          expiresAt: new Date(dueExpiry),
          updatedAt: new Date(Date.now() - 2 * DAY_MS),
        },
      },
    );

    const data = await request(server).get('/api/parks').set('Cookie', cookie);

    expect(data.status).toBe(200);
    expect(await storedExpiry()).toBe(dueExpiry);

    const check = await request(server)
      .get('/api/auth/get-session')
      .set('Cookie', cookie);

    expect(await storedExpiry()).toBeGreaterThan(dueExpiry);
    expect(String(check.headers['set-cookie'])).toMatch(/session_token=/);
  });
});
