import type { Server } from 'node:http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createAuth } from '../src/auth.js';
import { addUser } from '../src/commands/userCommands.js';
import { buildTestApp } from './support/buildTestApp.js';
import { listenOnLoopback } from './support/loopback.js';

const BASE_URL = 'http://localhost:3000';
const SIGN_IN = '/api/auth/sign-in/email';
const OVER_LIMIT = 'x'.repeat(11 * 1024);

describe('request rules on the auth endpoints', () => {
  let mongod: MongoMemoryServer;
  let connection: mongoose.Connection;
  let server: Server;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    const auth = createAuth({
      db: connection.getClient().db(),
      secret: 'test-secret-test-secret-test-secret',
      baseUrl: BASE_URL,
      trustedOrigins: [],
    });
    server = await listenOnLoopback(buildTestApp({}, { auth }));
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

  test.each([
    ['application/json', JSON.stringify({ email: OVER_LIMIT })],
    ['application/x-www-form-urlencoded', `email=${OVER_LIMIT}`],
    ['text/plain', OVER_LIMIT],
  ])('a %s body over 10 kB answers 413', async (contentType, body) => {
    const response = await request(server)
      .post(SIGN_IN)
      .set('Content-Type', contentType)
      .send(body);

    expect(response.status).toBe(413);
  });

  test('a sign-out with no body and no content type ends the session', async () => {
    const signedIn = await request(server)
      .post(SIGN_IN)
      .send({ email: 'ana@example.com', password: 'correct horse' });
    const cookie = (signedIn.headers['set-cookie'] as unknown as string[]).map(
      (value) => value.split(';')[0],
    );

    const response = await request(server)
      .post('/api/auth/sign-out')
      .set('Cookie', cookie)
      .set('Origin', BASE_URL)
      .set('Content-Length', '0');

    expect(response.status).toBe(200);
    const session = await request(server)
      .get('/api/auth/get-session')
      .set('Cookie', cookie);
    expect(session.body).toBeNull();
  });
});
