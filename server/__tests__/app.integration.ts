import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { buildTestApp } from './support/buildTestApp.js';

describe('app client serving', () => {
  let clientDist: string;

  beforeAll(() => {
    clientDist = mkdtempSync(join(tmpdir(), 'client-dist-'));
    writeFileSync(join(clientDist, 'index.html'), '<p>app</p>');
  });

  afterAll(() => {
    rmSync(clientDist, { recursive: true, force: true });
  });

  test('GET /trips/abc returns index.html when clientDist is set', async () => {
    const response = await request(buildTestApp({}, { clientDist })).get(
      '/trips/abc',
    );

    expect(response.status).toBe(200);
    expect(response.text).toBe('<p>app</p>');
  });

  test('GET a missing /assets file is 404, not index.html', async () => {
    const response = await request(buildTestApp({}, { clientDist })).get(
      '/assets/exportIcs-old.js',
    );

    expect(response.status).toBe(404);
    expect(response.text).not.toContain('<p>app</p>');
  });

  test.each(['/api', '/api/unknown'])(
    'GET %s still returns the JSON 404',
    async (path) => {
      const response = await request(buildTestApp({}, { clientDist })).get(
        path,
      );

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    },
  );

  test('without clientDist, GET /trips/abc is 404', async () => {
    const response = await request(buildTestApp()).get('/trips/abc');

    expect(response.status).toBe(404);
  });
});

describe('app cors', () => {
  const allowedOrigin = 'http://localhost:5173';

  test('answers the allowed origin with a cors header', async () => {
    const response = await request(
      buildTestApp({}, { corsOrigin: allowedOrigin }),
    )
      .get('/api/health')
      .set('Origin', allowedOrigin);

    expect(response.headers['access-control-allow-origin']).toBe(allowedOrigin);
  });

  test('gives another origin no cors header', async () => {
    const response = await request(
      buildTestApp({}, { corsOrigin: allowedOrigin }),
    )
      .get('/api/health')
      .set('Origin', 'https://evil.example');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('mounts no cors middleware without corsOrigin', async () => {
    const response = await request(buildTestApp())
      .get('/api/health')
      .set('Origin', allowedOrigin);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
