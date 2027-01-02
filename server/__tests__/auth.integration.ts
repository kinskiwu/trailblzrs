import type { Server } from 'node:http';
import { Router } from 'express';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { MAX_PASSWORD_LENGTH, createAuth } from '../src/auth.js';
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

    const response = await signIn('dev@roadies.test', 'dev password');

    expect(response.status).toBe(200);
  });
  describe('account changes by a signed-in user', () => {
    const PASSWORD = 'ben password';
    const cookieFor = async () => {
      const response = await signIn('ben@example.com', PASSWORD);
      return (response.headers['set-cookie'] as unknown as string[]).map(
        (value) => value.split(';')[0],
      );
    };
    const sessionUser = async (cookie: string[]) =>
      (await request(server).get('/api/auth/get-session').set('Cookie', cookie))
        .body?.user;
    const post = (path: string, cookie: string[], body: object) =>
      request(server).post(path).set('Cookie', cookie).send(body);

    beforeAll(async () => {
      await addUser(await auth.$context, {
        email: 'ben@example.com',
        name: 'Ben Wu',
        password: PASSWORD,
      });
    });

    test('a new user has the system theme', async () => {
      expect((await sessionUser(await cookieFor())).theme).toBe('system');
    });

    test('update-user stores the theme and the name on the account', async () => {
      const cookie = await cookieFor();

      const response = await post('/api/auth/update-user', cookie, {
        theme: 'dark',
        name: 'Ben W',
      });

      expect(response.status).toBe(200);
      expect(await sessionUser(cookie)).toMatchObject({
        theme: 'dark',
        name: 'Ben W',
      });
    });

    test('update-user rejects a theme outside the three values', async () => {
      const cookie = await cookieFor();

      const response = await post('/api/auth/update-user', cookie, {
        theme: 'purple',
      });

      expect(response.status).toBe(400);
      expect((await sessionUser(cookie)).theme).not.toBe('purple');
    });

    const PHOTO = 'https://example.com/me.png';

    test.each([
      ['a blank name', { name: '   ' }],
      ['a name of 61 characters', { name: 'x'.repeat(61) }],
      ['a number as the name', { name: 42 }],
      ['a null name', { name: null }],
      ['a photo', { name: 'Ben P', image: PHOTO }],
      ['a null photo', { image: null }],
    ])('update-user refuses %s', async (_case, update) => {
      const cookie = await cookieFor();
      const { name, image } = await sessionUser(cookie);

      const response = await post('/api/auth/update-user', cookie, update);

      expect(response.status).toBe(400);
      const after = await sessionUser(cookie);
      expect([after.name, after.image]).toEqual([name, image]);
    });

    test('update-user trims a name, and a theme change alone keeps it', async () => {
      const cookie = await cookieFor();
      const longest = 'x'.repeat(60);

      const renamed = await post('/api/auth/update-user', cookie, {
        name: `  ${longest}  `,
        theme: 'dark',
      });
      expect(await sessionUser(cookie)).toMatchObject({
        name: longest,
        theme: 'dark',
      });
      const themed = await post('/api/auth/update-user', cookie, {
        theme: 'light',
      });

      expect([renamed.status, themed.status]).toEqual([200, 200]);
      expect(await sessionUser(cookie)).toMatchObject({
        name: longest,
        theme: 'light',
      });
    });

    test('verify-password is not served', async () => {
      const response = await post(
        '/api/auth/verify-password',
        await cookieFor(),
        {
          password: PASSWORD,
        },
      );

      expect(response.status).toBe(404);
    });

    test('change-password needs the current password', async () => {
      const cookie = await cookieFor();

      const response = await post('/api/auth/change-password', cookie, {
        currentPassword: 'not it',
        newPassword: 'another password',
      });

      expect(response.status).toBe(400);
      expect((await signIn('ben@example.com', PASSWORD)).status).toBe(200);
    });

    test.each([
      ['a wrong current password', PASSWORD, 'not it', 'INVALID_PASSWORD'],
      [
        'a new password over the maximum',
        'x'.repeat(MAX_PASSWORD_LENGTH + 1),
        PASSWORD,
        'PASSWORD_TOO_LONG',
      ],
    ])(
      'change-password answers 400 with a code for %s',
      async (_case, newPassword, currentPassword, code) => {
        const response = await post(
          '/api/auth/change-password',
          await cookieFor(),
          { currentPassword, newPassword },
        );

        expect(response.status).toBe(400);
        expect(response.body.code).toBe(code);
      },
    );

    test('change-password replaces the password and ends the other sessions', async () => {
      const otherDevice = await cookieFor();
      const thisDevice = await cookieFor();

      const response = await post('/api/auth/change-password', thisDevice, {
        currentPassword: PASSWORD,
        newPassword: 'another password',
        revokeOtherSessions: true,
      });

      expect(response.status).toBe(200);
      expect(await sessionUser(otherDevice)).toBeFalsy();
      const renewed = (
        response.headers['set-cookie'] as unknown as string[]
      ).map((value) => value.split(';')[0]);
      expect(await sessionUser(renewed)).toBeTruthy();
      expect((await signIn('ben@example.com', PASSWORD)).status).toBe(401);
      expect((await signIn('ben@example.com', 'another password')).status).toBe(
        200,
      );
    });
  });
});
